# Swift 6 并发

## 构建设置

- `SWIFT_VERSION = 6`;Xcode 27.1 编译器为 Swift 6.4。Package 使用 `swift-tools-version: 6.2` 及以上(与团队最低 Xcode 对齐,推荐 6.4),默认 Swift 6 模式。
- App target 与 UI 相关模块(Swift 6.2+):`SWIFT_DEFAULT_ACTOR_ISOLATION = MainActor`、`SWIFT_APPROACHABLE_CONCURRENCY = YES`;Package 中对应 `.defaultIsolation(MainActor.self)`。网络、持久化等非 UI 模块保持 `nonisolated` 默认。
- 迁移旧项目:先 Swift 5 模式 + `SWIFT_STRICT_CONCURRENCY = complete` 清理警告,逐模块切换到 Swift 6。

## 规则

- UI 类型(视图模型、导航、协调器)标注 `@MainActor`;视图本身已隔离到主 actor。
- 跨隔离域传递的类型必须 `Sendable`:优先值类型;引用类型用 `final class` + 不可变属性,或 actor,或 `Mutex`(Synchronization 框架)保护状态。
- **Noncopyable 锁与 Objective-C block 边界**:`Synchronization.Mutex` 属于 `~Copyable`(不可拷贝值类型),直接作为局部变量或值属性被 Objective-C block / C 回调闭包捕获(例如 `AVAudioConverter.convert(to:error:withInputFrom:)`、CoreAudio / AVFoundation 音频回调)会在 Swift 6.4+ 触发编译错误 `copy of noncopyable typed value`。跨 ObjC block 捕获或需按引用共享锁时,改用 `OSAllocatedUnfairLock<State>`(`import os`)等 `Sendable` 引用类型锁,或将锁封装在 `final class` 实例内部按引用捕获(实时音频线程锁临界区内严禁分配内存、I/O、阻塞等待或 `await`)。
- `@unchecked Sendable`、`nonisolated(unsafe)`、`@preconcurrency import` 仅作过渡,必须附注原因与移除计划。
- CPU 密集工作移出主 actor:`@concurrent` 函数(6.2+)或独立 actor,不用 `Task.detached` 作为默认手段。
- 使用结构化并发:`async let`、`withTaskGroup`、`withThrowingDiscardingTaskGroup`;视图中的异步工作用 `.task`/`.task(id:)`,随视图生命周期自动取消。
- 非结构化 `Task {}` 需有持有者并在适当时机 `cancel()`;长循环检查 `Task.isCancelled` / `try Task.checkCancellation()`。
- actor 方法中 `await` 之后不要假设状态未变(重入);在 await 前后重新读取状态。
- 回调 API 转换:`withCheckedThrowingContinuation`,确保每条路径恰好 resume 一次;事件流用 `AsyncStream`,设置 `onTermination` 清理资源。
- 不在 actor 或主线程上使用阻塞调用(`semaphore.wait()`、同步网络)。
- Combine 仅用于既有代码;新代码使用 `AsyncSequence` 与 Observation。

## 异步生命周期状态机与代际令牌(Generation Token)

- **单调递增 `generation` 令牌**:当会话控制器拥有 `.idle` / `.preparing` / `.running` / `.draining` / `.failed` 等状态,且 `start()` / `drain()` 需跨越多个 `await`(如硬件预热、音频流与识别会话启动)时,每次状态跃迁或 `stop()` 都递增 `generation: UInt64`。在**每一个 `await` 恢复点之后以及 `catch` 块内部**都必须校验 `self.generation == token && self.status == expectedStatus`;若不匹配,仅对当前已创建的局部旧资源做 teardown 并立即 `return`,绝不让旧任务“复活”为 `.running` 或在取消后把 `.idle` 覆写为 `.failed`、也绝不让完成的 `drain()` 覆写期间发生的 `.failed`。
- **`.preparing` 取消与流收口**:`.preparing` 期间收到 `stop()` 必须按取消语义立即收口——递增 `generation`、同步复位 `status = .idle` 及一切瞬态 UI 缓冲文本(防止 `session == nil` 但 UI 状态仍卡在活跃态),并显式调用 `eventContinuation.finish()` 结束事件流,避免消费端 `await eventsTask?.value` 永久挂起死锁。
- **动态子任务字典与清理句柄串行化**:按事件派发的并发子任务(如逐句翻译)保存在 `[UUID: Task<Void, Never>]` 中并在任务体内 `defer` 自清理;`fail()` / `stop()` 触发的异步资源释放任务需保存 `cleanupTask` 句柄,下一次 `start()` 开始采集前先 `await cleanupTask?.value`,防止用户快速重试造成新旧采集管线重叠。

```swift
@MainActor
@Observable
final class LiveSessionController {
    enum Status: Equatable { case idle, preparing, running, draining, failed(String) }

    private(set) var status: Status = .idle
    private var generation: UInt64 = 0
    private var activeSession: CaptureSession?
    private var eventsTask: Task<Void, Never>?
    private var eventContinuation: AsyncStream<SessionEvent>.Continuation?
    private var itemTasks: [UUID: Task<Void, Never>] = [:]
    private var cleanupTask: Task<Void, Never>?

    func start() async {
        guard status == .idle || status.isFailed else { return }
        if let pendingCleanup = cleanupTask {
            await pendingCleanup.value          // 等待上一次清理收尾,避免新旧管线重叠
            guard status == .idle || status.isFailed else { return }
        }

        generation &+= 1
        let token = generation
        status = .preparing

        var localSession: CaptureSession?
        do {
            try await prewarmResources()
            guard generation == token, status == .preparing else { return }

            let session = try await openCaptureSession()
            guard generation == token, status == .preparing else {
                await session.teardown()        // 代际已过时:仅清理局部旧资源
                return
            }
            localSession = session

            try await session.beginStreaming()
            guard generation == token, status == .preparing else {
                await session.teardown()
                return
            }

            activeSession = session
            status = .running
            startConsumingEvents(from: session, token: token)
        } catch {
            if let localSession { await localSession.teardown() }
            guard generation == token, status == .preparing else { return }
            fail(with: error)
        }
    }

    func stop() async {
        generation &+= 1
        let token = generation
        let wasPreparing = (status == .preparing)
        cancelItemTasks()
        eventContinuation?.finish()             // 显式结束事件流,防止消费端永久挂起
        eventContinuation = nil

        if wasPreparing {
            status = .idle                      // .preparing 取消立即同步复位与清缓冲
            clearTransientBuffers()
            eventsTask?.cancel()
            eventsTask = nil
            return
        }

        status = .draining
        let session = activeSession
        activeSession = nil
        let task = Task { [eventsTask] in
            await session?.teardown()
            await eventsTask?.value
        }
        cleanupTask = task
        await task.value
        guard generation == token, status == .draining else { return }
        cleanupTask = nil
        status = .idle
    }

    private func enqueueItemWork(id: UUID, work: @escaping @Sendable () async -> Void) {
        itemTasks[id] = Task { [weak self] in
            defer { self?.itemTasks.removeValue(forKey: id) }
            await work()
        }
    }
}
```

## 示例

```swift
actor ImageCache {
    private var storage: [URL: Data] = [:]

    func data(for url: URL, loader: @Sendable (URL) async throws -> Data) async throws -> Data {
        if let cached = storage[url] { return cached }
        let data = try await loader(url)
        storage[url] = data   // 重入:重新写入是幂等的
        return data
    }
}
```

## 测试

- 异步测试直接 `async`;用 `confirmation` 验证回调次数;不使用 `sleep` 等待。
- 主 actor 代码的测试函数或 Suite 标注 `@MainActor`。
- 开启 Thread Sanitizer 运行一次完整测试计划(见 `ui-automation.md`)。
