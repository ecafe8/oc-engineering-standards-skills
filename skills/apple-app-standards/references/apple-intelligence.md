# Apple Intelligence 与端侧 AI 调用规范

AI 相关框架迭代快。写代码前必须用 Context7(`/websites/developer_apple_foundationmodels`)或 developer.apple.com 核对当前 SDK 的签名、可用平台与版本;本文只列稳定原则。

## 能力选型

| 需求 | 首选 |
| --- | --- |
| 文本生成、摘要、抽取、分类、结构化输出、工具调用 | Foundation Models(`SystemLanguageModel`) |
| 系统级写作/图像能力 | Writing Tools(系统文本控件自动获得)、Image Playground(`imagePlaygroundSheet`)、Genmoji(`NSAdaptiveImageGlyph`) |
| 让 Siri / Apple Intelligence / Visual Intelligence 调用 App 功能 | App Intents(`AppIntent`、`AppEntity`、assistant schemas) |
| 文字识别、条码、人脸、图像分析 | Vision(Swift API,如 `RecognizeTextRequest`) |
| 语言识别、分词、词嵌入 | NaturalLanguage |
| 语音转文字 | Speech(26+ `SpeechAnalyzer`/`SpeechTranscriber`;旧版 `SFSpeechRecognizer`) |
| 翻译 | Translation(`translationTask`、`TranslationSession`) |
| 自定义模型 | Core ML(Create ML 训练或转换);大模型可评估 MLX Swift |

优先端侧;需要云端模型时,向用户明确告知并获得同意,遵守隐私政策与审核指南 5.1。

## Foundation Models

### 可用性(必须)

默认基线(26+)无需版本分支即可 `import FoundationModels`;扩展基线需 `#available(iOS 26, macOS 26, *)`。27 SDK 新增了 `PrivateCloudComputeLanguageModel`(私有云计算模型,可用性原因含 `systemNotReady`),使用前查文档并告知用户数据会离开设备。

```swift
import FoundationModels

switch SystemLanguageModel.default.availability {
case .available:
    showAIFeature()
case .unavailable(.deviceNotEligible):
    hideAIFeature()                     // 设备不支持,永久降级
case .unavailable(.appleIntelligenceNotEnabled):
    showEnableAppleIntelligenceHint()   // 引导用户到设置
case .unavailable(.modelNotReady):
    showRetryLater()                    // 模型下载中
@unknown default:
    hideAIFeature()
}
```

- 所有 AI 功能都有非 AI 的降级路径;核心流程不能依赖模型可用。
- 观察可用性变化(视图中读取并在出现时刷新),不在启动时缓存一次就结束。
- 检查语言支持:`supportedLanguages` / `supportsLocale(_:)`。

### 会话

- 通过协议封装(`TextAssistant`),视图不直接持有 `LanguageModelSession`,便于测试与替换。
- `instructions` 定义角色和约束,由开发者编写;用户输入只放进 prompt,不拼接进 instructions,防止提示词注入。
- 一个会话串行处理请求;检查 `session.isResponding`,避免并发调用同一会话。
- 交互式输出用 `streamResponse` 并逐步渲染;首屏前可调用 `prewarm()`。
- 上下文窗口有限(约 4096 token,含 instructions、prompt、输出);长任务拆分或创建新会话并携带摘要。

### 结构化输出

```swift
@Generable
struct TripPlan {
    @Guide(description: "Short trip title")
    var title: String
    @Guide(description: "Daily activities", .count(3))
    var days: [String]
}

let response = try await session.respond(to: prompt, generating: TripPlan.self)
```

- 优先 `@Generable` 类型而非解析自由文本;用 `@Guide` 约束范围、数量、枚举值。
- 属性顺序即生成顺序,先放依赖性低的字段。

### 工具调用

```swift
struct SearchRecipesTool: Tool {
    let name = "searchRecipes"
    let description = "Searches local recipes."

    @Generable
    struct Arguments {
        @Guide(description: "Keyword")
        var keyword: String
    }

    func call(arguments: Arguments) async throws -> [String] {
        try await recipeStore.search(arguments.keyword)
    }
}
```

- 工具只暴露最小能力,执行前校验参数;涉及写操作或隐私数据时需用户确认。
- 工具名称、描述简短,避免占用上下文。

### 错误处理

捕获 `LanguageModelSession.GenerationError`:

| 错误 | 处理 |
| --- | --- |
| `exceededContextWindowSize` | 新建会话,缩短 prompt 或输出后重试 |
| `guardrailViolation` | 向用户展示中性提示,不重试同一内容 |
| `unsupportedLanguageOrLocale` | 降级或提示语言不支持 |
| 其他(限流、取消等) | 记录日志,提供重试 |

### 测试与评估

- 单元测试使用 Mock 实现协议,不依赖真实模型。
- 使用 Xcode 的 Foundation Models Instrument 与 Playground(`#Playground`)调试 prompt;为关键 prompt 建立固定样例集,系统更新后回归评估。
- 模型输出不确定:UI 测试只断言结构与状态,不断言具体文本。

## Translation(端侧翻译)

- **视图触发与初始态**:语言包可用性探测必须绑定 `.task(id: RefreshKey(pair: currentPair, nonce: refreshNonce))`(不能用无参 `.task`,否则切换语言对或完成下载后不刷新);异步检查返回前初始状态必须为明确的 `.checking`,严禁默认初始化为 `.installed` 导致首屏误闪“已安装”。
- **禁止吞错与 `A → B → A` 竞态防护**:在 `.translationTask(configuration)` 中调用 `try await session.prepareTranslation()` 或 `translate(...)` 时严禁用 `try?` 静默吞错。引入单调递增请求号与 `(id: UInt64, pair: LanguagePair)` 令牌,在写回任何 UI 状态及 `catch` 错误处理前统一校验 `!Task.isCancelled && activeRequestID == token.id && currentPair == token.pair`,避免页面退出或用户快速 `A → B → A` 往返切换时旧请求回调或报错污染新状态。
- **严禁在 `.translationTask(configuration)` 内先置 `configuration = nil` 再 `await` 刷新(自取消卡死陷阱)**:在 `.translationTask(configuration) { session in ... }` 闭包内完成 `try await session.prepareTranslation()` 后,若先把 `configuration = nil` 再在同一闭包内 `await refresh()`,SwiftUI 响应 `configuration = nil` 会**立即取消当前 `.translationTask` 闭包所在的 `Task`**(同时中断 `TranslationAPISupportExtension` XPC,常见 `TranslationErrorDomain Code=14`)。一旦 `refresh()` 在挂起前将状态置为 `.checking`,随后在 `guard !Task.isCancelled` 早退,界面就会**永久卡死在「正在检查…」**。必须将 `configuration = nil` 放在闭包末尾,并通过递增独立的 `refreshNonce` 驱动外部 `.task(id: RefreshKey(pair: currentPair, nonce: refreshNonce))` 在独立取消作用域内执行状态重查。
- **同意页关闭早于后台下载落盘(禁止 `prepareTranslation()` 返回即硬设 `.installed`)**:系统下载同意页(`TranslationAPISupportExtension`)在用户点击同意并完成 preflight 后即从 `prepareTranslation()` 返回,但 `translationd` 实际在后台仍需数分钟把资产落盘;期间 `LanguageAvailability.status(from:to:)` 仍返回 `.supported`(框架无 `.downloading` 枚举值)。因此 `prepareTranslation()` 正常返回后严禁直接写死 `packState = .installed`,而应触发独立重查:若实测状态仍为 `.supported`,UI 应提示「系统正在后台下载语言包」,并组合**受控定时轻轮询**(视图消失、语言对切换、状态变为 `.installed` 或超时即停)+ **窗口重新激活自动重查**(如 macOS `NSApplication.didBecomeActiveNotification` / `scenePhase == .active`)+ **手动刷新入口**。
- **检查态与运行态 `preferredStrategy` 一致**:可用性检查所使用的 `LanguageAvailability` 策略配置(在支持 `preferredStrategy:` 的 SDK 版本中)必须与运行态 `TranslationSession` 的策略(如 `.lowLatency`)保持一致,避免检查显示已安装但运行态因策略不匹配触发重新准备或失败。
- **取消错误链归一化**:将 `CancellationError`、`CocoaError.userCancelled`(`NSUserCancelledError`)、`URLError.cancelled`(`NSURLErrorCancelled`)及 `TranslationError.alreadyCancelled`(含递归检查 `(error as NSError).underlyingErrors` 错误链)统一归类为用户或生命周期取消并静默收口,不得当作失败弹窗或错误横幅提示。
- **语言码等价对齐**:持久化配置中的简写/区域码与系统 `Locale.Language`(如 `zh` ↔ `zh-Hans`/`zh-CN`、`zh-Hant` ↔ `zh-TW`)不可直接做字符串相等匹配,须使用 `Locale.Language.isEquivalent(to:)`(配合规范化 `minimalIdentifier`)对齐,并为 SwiftUI `Picker` 的绑定值提供候选列表包含性兜底,消除无效 selection 警告。

```swift
import Foundation
import SwiftUI
import Translation

@MainActor
@Observable
final class LanguagePackModel {
    enum PackState: Equatable { case checking, installed, supported, unsupported, failed(String) }
    struct RequestToken: Equatable { let id: UInt64; let pair: LanguagePair }
    struct RefreshKey: Equatable, Hashable { let pair: LanguagePair; let nonce: UInt64 }

    private(set) var packState: PackState = .checking   // 严禁默认 .installed
    private(set) var isDownloadingInBackground = false
    private(set) var currentPair: LanguagePair
    private(set) var refreshNonce: UInt64 = 0
    private var activeRequestID: UInt64 = 0

    var refreshKey: RefreshKey { RefreshKey(pair: currentPair, nonce: refreshNonce) }

    init(initialPair: LanguagePair) {
        self.currentPair = initialPair
    }

    func selectPair(_ pair: LanguagePair) {
        currentPair = pair
        isDownloadingInBackground = false
        packState = .checking
        refreshNonce &+= 1
    }

    func requestRefresh() {
        refreshNonce &+= 1
    }

    func beginRequest(for pair: LanguagePair) -> RequestToken {
        currentPair = pair
        activeRequestID &+= 1
        return RequestToken(id: activeRequestID, pair: pair)
    }

    /// 由外部独立 `.task(id: model.refreshKey)` 触发,处于与 `.translationTask` 解耦的取消作用域
    func refreshStatus(
        for pair: LanguagePair,
        checkStatus: (LanguagePair) async -> LanguageAvailability.Status
    ) async {
        let token = beginRequest(for: pair)
        if !isDownloadingInBackground {
            packState = .checking
        }
        let status = await checkStatus(pair) // 检查态 preferredStrategy 与运行态 TranslationSession 保持一致
        guard !Task.isCancelled, activeRequestID == token.id, currentPair == token.pair else { return }
        switch status {
        case .installed:
            isDownloadingInBackground = false
            packState = .installed
        case .supported:
            packState = .supported
        case .unsupported:
            isDownloadingInBackground = false
            packState = .unsupported
        @unknown default:
            isDownloadingInBackground = false
            packState = .unsupported
        }
    }

    /// 仅在 `.translationTask` 闭包内执行;禁止直接硬设 `.installed`,也不在此处 await refreshStatus()
    func prepare(using session: TranslationSession, token: RequestToken) async {
        do {
            try await session.prepareTranslation()
            guard !Task.isCancelled, activeRequestID == token.id, currentPair == token.pair else { return }
            isDownloadingInBackground = true
            refreshNonce &+= 1  // 驱动外部 .task(id: refreshKey) 重查真实落盘状态
        } catch {
            guard !Task.isCancelled, activeRequestID == token.id, currentPair == token.pair else { return }
            if Self.isCancellationError(error) {
                refreshNonce &+= 1
                return
            }
            isDownloadingInBackground = false
            packState = .failed(error.localizedDescription)
        }
    }

    static func isCancellationError(_ error: Error) -> Bool {
        if error is CancellationError { return true }
        if let translationError = error as? TranslationError,
           case .alreadyCancelled = translationError {
            return true
        }
        let nsError = error as NSError
        if nsError.domain == NSCocoaErrorDomain && nsError.code == NSUserCancelledError { return true }
        if nsError.domain == NSURLErrorDomain && nsError.code == NSURLErrorCancelled { return true }
        return nsError.underlyingErrors.contains(where: isCancellationError)
    }

    static func resolvedLanguage(
        storedIdentifier: String,
        candidates: [Locale.Language]
    ) -> Locale.Language {
        let target = Locale.Language(identifier: storedIdentifier)
        if let matched = candidates.first(where: { $0.isEquivalent(to: target) }) {
            return matched
        }
        let normalized = target.minimalIdentifier
        return candidates.first(where: { $0.minimalIdentifier == normalized })
            ?? candidates.first
            ?? target
    }
}

// 视图侧将 `.translationTask` 与状态刷新 `.task(id:)` 解耦:
// .task(id: model.refreshKey) {
//     await model.refreshStatus(for: model.currentPair, checkStatus: availabilityService.status)
// }
// .task(id: model.isDownloadingInBackground) {
//     guard model.isDownloadingInBackground else { return }
//     for _ in 0..<24 { // 受控定时轻轮询:视图消失、切语言、落盘 .installed 或超时即停
//         try? await Task.sleep(for: .seconds(5))
//         guard !Task.isCancelled, model.isDownloadingInBackground else { break }
//         model.requestRefresh()
//     }
// }
// .translationTask(downloadConfiguration) { session in
//     let token = model.beginRequest(for: model.currentPair)
//     await model.prepare(using: session, token: token)
//     downloadConfiguration = nil // 必须置于闭包末尾,避免先置 nil 触发自取消
// }
// 配合窗口激活通知(macOS NSApplication.didBecomeActiveNotification / scenePhase == .active)与手动刷新按钮调用 model.requestRefresh()
```

## Speech(26+ SpeechAnalyzer / SpeechTranscriber 与 AssetInventory 配额)

- **`SpeechTranscriber.installedLocales` 与 `AssetInventory.status(forModules:)` 的每 App 预留语义差异**:在 macOS / iOS 26+(含 macOS 27.3 实测)下,即便系统磁盘已安装目标 ASR 模型且 `await SpeechTranscriber.installedLocales` 已包含该 locale,只要**当前 App 尚未调用 `try await AssetInventory.reserve(locale:)` 为自身预留该 locale**(`await AssetInventory.reservedLocales` 未包含它,每 App 独立配额上限 `AssetInventory.maximumReservedLocales` 实测为 `5`),`await AssetInventory.status(forModules: [transcriber])` **仍会返回 `.supported` 而非 `.installed`**。若此时直接启动 `SpeechAnalyzer`,会报错 `SFSpeechErrorDomain Code=10 ("Cannot use modules with unallocated locales")`。
- **三态识别模型**:不得把 `AssetInventory.status == .supported` 一刀切当作“未下载”;状态模型必须区分三态:
  1. **本 App 已就绪**:`AssetInventory.status(forModules: [transcriber]) == .installed`。
  2. **系统磁盘已安装、待本 App 预留**:`AssetInventory.status == .supported`,且 `await SpeechTranscriber.installedLocales` 中存在与目标 locale 等效(按 BCP-47 / `Locale.Language.isEquivalent(to:)`)的 locale。
  3. **未安装需下载**:目标 locale 不在 `SpeechTranscriber.installedLocales` 中,需在用户显式触发下载后走 `AssetInventory.assetInstallationRequest(supporting: [transcriber])`。
- **零网络流量即时 `reserve(locale:)` 与配额满处理**:在坚守「禁止静默触发网络下载」原则下,当用户显式启动识别或点击启用某语言时,若目标 locale 已在 `SpeechTranscriber.installedLocales` 中,可直接调用 `try await AssetInventory.reserve(locale:)` 零网络流量绑定本地模型并复查 `AssetInventory.status(forModules:)`。同时须捕获并处理配额满错误(如 `tooManyAssetLocalesAllocated`),向用户提示配额已达上限(`AssetInventory.maximumReservedLocales`)或先通过 `AssetInventory.release(reservedLocale:)` 释放闲置语言后再预留。

```swift
import Foundation
import Speech

enum SpeechAssetState: Equatable, Sendable {
    case readyForApp
    case installedOnSystemNeedsReservation(Locale)
    case downloadRequired
    case unsupported
}

struct SpeechAssetCoordinator: Sendable {
    func availability(for locale: Locale) async -> SpeechAssetState {
        let transcriber = SpeechTranscriber(locale: locale, preset: .transcription)
        let status = await AssetInventory.status(forModules: [transcriber])
        switch status {
        case .installed:
            return .readyForApp
        case .supported:
            let installed = await SpeechTranscriber.installedLocales
            if let matched = installed.first(where: { $0.language.isEquivalent(to: locale.language) }) {
                return .installedOnSystemNeedsReservation(matched)
            }
            return .downloadRequired
        case .unsupported:
            return .unsupported
        @unknown default:
            return .unsupported
        }
    }

    /// 零网络流量预留已存在于系统磁盘的模型;不在 installedLocales 中时绝不静默下载
    func reserveInstalledLocale(
        _ matchedLocale: Locale,
        releasing fallbackLocale: Locale? = nil
    ) async throws -> SpeechAssetState {
        do {
            try await AssetInventory.reserve(locale: matchedLocale)
        } catch {
            let isQuotaFull = (error as NSError).localizedDescription.contains("tooManyAssetLocalesAllocated")
                || String(describing: error).contains("tooManyAssetLocalesAllocated")
            guard isQuotaFull, let fallbackLocale else { throw error }
            await AssetInventory.release(reservedLocale: fallbackLocale)
            try await AssetInventory.reserve(locale: matchedLocale)
        }
        return await availability(for: matchedLocale)
    }
}
```

## 隐私与合规

- 不把用户数据发送到第三方服务而不告知;端侧处理也要在隐私说明中如实描述。
- AI 生成内容需可识别(标注、可编辑、可撤销),对重要决策保留人工确认。
- 遵守 Apple 的 Foundation Models 可接受使用要求,不用于被禁止的用途。
