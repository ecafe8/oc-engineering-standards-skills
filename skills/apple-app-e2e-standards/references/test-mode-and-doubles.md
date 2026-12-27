# 测试模式、系统 API 替身与数据夹具

## 测试模式的编译与启动

双重保护:

1. 编译条件:测试分支放在 `#if DEBUG` 中。Release 不编译替身实现与测试入口。
2. 运行条件:只有存在启动参数 `-uiTesting` 时才启用替身。

```swift
#if DEBUG
enum TestMode {
    static var isEnabled: Bool {
        ProcessInfo.processInfo.arguments.contains("-uiTesting")
    }
    static var scenario: String? {
        ProcessInfo.processInfo.environment["E2E_SCENARIO"]
    }
}
#endif
```

- 替身实现与测试模式代码放在 App 组装层(App target)或专门的 `TestSupport` 模块中,**不得放进 Feature 或 Core 的业务代码路径**。
- CI 检查 Release 产物中不包含替身类型名(例如对 Release 构建的二进制执行 `nm` 或 `strings` 检查 `Stub`/`Replay` 前缀的符号)。发现即失败。

模板见 `assets/templates/TestModeConfig.swift.template`。

## 系统能力的协议与替身

每个系统能力在 Core 中定义协议,Live 实现调用系统框架,测试实现为替身。常见能力:

| 能力 | 协议示例 | Live 实现 | e2e 替身 |
| --- | --- | --- | --- |
| 麦克风 / 系统音频 | `AudioSource` | 采集框架 | `FileAudioSource`(读取夹具) |
| 语音识别 | `SpeechProvider` | 系统语音框架 | `ReplaySpeechProvider`(按录制结果输出)或固定事件的 `StubSpeechProvider` |
| 翻译 | `Translator` | 系统翻译框架 | `StubTranslator`(按句子输出固定译文,格式 `[ZH] <原文>`) |
| 语言包状态 | `LanguagePackStatusProvider` | 系统可用性查询 | 按 `E2E_SCENARIO` 返回 `installed` / `downloading` / `supported` / `unsupported` |
| 权限 | `PermissionProvider` | 系统权限查询与请求 | 按场景返回 `authorized` / `denied` / `notDetermined` |
| 持久化 | `Repository` | 文件或数据库 | 临时目录实现 |

规则:

- 替身返回**确定性**结果,使用固定输入、固定顺序。
- 替身的行为由场景决定,不在用例里直接修改替身内部状态(除非通过场景参数)。
- 替身实现的协议需要遵守与 Live 实现相同的并发约束(`Sendable`、`@MainActor` 标注一致)。
- 替身需要有自己的单元测试,保证它与协议语义一致,避免 e2e 通过但真实行为不同。

## 场景表

每个场景一行,写在 `Support/Scenarios.swift` 或文档中,便于审查:

```
scenario                 权限      语言包        语音替身          翻译替身
happyPathEnglish         authorized installed    replay:en-01     stub
languagePackMissing      authorized unsupported  -                -
permissionDenied         denied     installed    -                -
```

## 数据夹具

- 静态 JSON 样例放在 `UITests/Fixtures/`,随测试 target 打包。
- 音频夹具与标注见 `pipeline-replay.md`。
- 夹具必须可追溯:记录来源、录制设备、语言、时长、授权说明。
- 不使用真实用户数据、真实账号或他人声音。

## 数据隔离

- 每个用例设置 `E2E_DATA_DIR`,指向 `FileManager.default.temporaryDirectory` 下的唯一子目录。
- App 启动时在测试模式下清空该目录;用例结束后由测试删除。
- 不写入真实的 `UserDefaults` suite;测试模式使用独立 suite 名,例如 `e2e.<uuid>`。
- 不访问网络。需要网络相关行为时,使用替身或 `URLProtocol` 拦截。

## 时间与随机性

- 时间注入:`Clock` 协议,测试模式使用可控时钟。
- 随机性注入:需要 ID 或随机数时使用可注入的生成器,测试中固定种子。
- 不断言依赖当前时间的相等关系;断言区间或相对顺序。
