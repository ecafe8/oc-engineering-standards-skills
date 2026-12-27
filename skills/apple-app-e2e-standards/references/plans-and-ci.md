# 测试计划、设备矩阵、命令与 CI

## 测试计划(.xctestplan)

| 计划 | 包含 | 触发 |
| --- | --- | --- |
| `Unit` | L0、L1 单元与集成测试 | 每次 PR |
| `Smoke` | L3 关键旅程 + 无障碍审计 + L2 `stub` 回放 | 每次 PR |
| `Full` | 全部 L3、多配置(深色、AX 字号、RTL 伪语言、长文案) | 合并主干 / 每晚 |
| `Replay` | L2 `live` 回放与基线对比 | 每晚或手动 |
| `Sanitizers` | Thread / Address Sanitizer 运行 `Unit` 与 `Smoke` | 每晚 |

- 测试计划文件放在 `TestPlans/`,命名与上表一致。
- 用例通过 `Tags`(Swift Testing)或 test plan 的分组选择,不复制用例文件。
- 每个计划中的用例数量与耗时在 CI 中记录,超出预算时拆分。

## 命令

```bash
# 构建一次,多计划复用
xcodebuild build-for-testing -scheme <App> -testPlan Smoke \
  -destination 'platform=macOS' -derivedDataPath build

# 执行
xcodebuild test-without-building -scheme <App> -testPlan Smoke \
  -destination 'platform=macOS' -derivedDataPath build \
  -resultBundlePath build/Smoke.xcresult

# 摘要
xcrun xcresulttool get test-results summary --path build/Smoke.xcresult
```

iOS 模拟器示例:

```bash
xcrun simctl list devices available
xcodebuild test-without-building -scheme <App> -testPlan Smoke \
  -destination 'platform=iOS Simulator,OS=latest,name=<iPhone 机型>' \
  -derivedDataPath build -resultBundlePath build/Smoke-ios.xcresult
```

- 设备名随 Xcode 版本变化,CI 中先解析 `simctl list` 或使用 `OS=latest`。
- 模拟器预置:`simctl boot`、`simctl status_bar <udid> override`(固定状态栏,截图一致)、`simctl privacy <udid> grant|revoke|reset`。
- 不稳定用例复跑只用于诊断,不得通过自动重试获得通过结果。

## 设备矩阵

| 平台 | 最低 | 最新 | 说明 |
| --- | --- | --- | --- |
| macOS | 最低部署版本 | 当前 macOS | 屏幕录制、悬浮面板需真机验证 |
| iOS | 小屏 iPhone | 最新 iPhone | 横竖屏、最大 Dynamic Type |
| iPadOS | 分屏用例 | 最新 iPad Pro | 窗口尺寸与分屏 |
| watchOS | 小尺寸表 | Ultra | 与 iPhone 配对与独立两种场景 |
| iPhone Duo | 外屏 | 内屏展开 / 半折 | 见 `apple-app-standards/references/platforms/iphone-duo.md` |

项目只覆盖自身支持的平台,在 `plans-and-ci.md` 的项目示例中写明矩阵。

## CI

- 流水线顺序:环境检查 -> 解析依赖 -> lint -> `build-for-testing` -> `Unit` -> `Smoke` -> 上传 `.xcresult`。主干额外运行 `Full`、`Sanitizers`。
- 固定 Xcode 版本与模拟器运行时,缓存 SPM 与 DerivedData。
- 上传 `.xcresult` 与 `report.md`;不上传包含识别或翻译文本的 trace。
- 签名在 CI 中不需要(e2e 使用 Debug 构建)。若必须签名,使用 CI Secret,不提交证书。
- Release 构建检查(替身符号不得出现)作为独立步骤。

## 不稳定用例

- 连续两次运行结果不一致的用例进入 quarantine:标记 `.disabled("<原因> <缺陷单号>")`,并建立缺陷单。
- quarantine 用例仍在独立计划中运行,结果不计入门禁,但每周查看是否可恢复。
- 不使用 `XCTSkip` 隐藏失败;只在环境确实不具备条件(如缺少某语言包)时使用,并写明原因。

## 验收映射

每条验收条款在 `plans-and-ci.md` 项目示例或项目文档中对应至少一个用例或一项手动检查。没有对应项的验收条款视为未覆盖,在交付报告中列出。
