---
name: apple-app-e2e-standards
description: Apple 平台(iOS、iPadOS、macOS、watchOS)原生应用端到端测试规范:测试分层与边界、XCUITest 页面对象与定位器、测试模式注入与系统 API 替身、真实音频/管线回放 e2e、权限与设备预置、xctestplan 分层、xcodebuild 命令与 CI 门禁、失败产物与隐私约束。适用于为 Xcode 工程或 Swift Package 新增、修改、评审端到端用例或其支撑代码(UITests target、Fixtures、Lab 回放、TestPlans、测试模式配置)。与 apple-app-standards 配合使用;非 Apple 原生项目(Playwright、Maestro、Detox)不需要加载。
compatibility: 运行需要 macOS 26.6+ 与 Xcode 27.1+;无 Xcode 环境时只能静态评审,并须在报告中列出未验证项。
---

# Apple 应用端到端测试规范

本规范补充 `apple-app-standards`(该 skill 的 `references/testing.md` 与 `references/ui-automation.md` 负责单元测试与通用 UI 自动化)。本规范关注**端到端**:从真实入口(UI 操作或管线输入)到可观察输出的完整链路。

## 参考文件

路径相对本 Skill 目录,按任务读取:

| 主题 | 文件 |
| --- | --- |
| 测试分层、范围与边界 | `references/layers.md` |
| XCUITest:启动、页面对象、定位器、等待、权限 | `references/ui-e2e.md` |
| 测试模式、系统 API 替身、夹具与数据隔离 | `references/test-mode-and-doubles.md` |
| 音频/管线回放 e2e(无 UI) | `references/pipeline-replay.md` |
| xctestplan 分层、设备矩阵、命令、CI、产物 | `references/plans-and-ci.md` |
| 隐私与报告内容 | `references/privacy-and-reports.md` |
| 示例:mumu 端侧实时翻译的测试规划与目录 | `references/examples/mumu-live-translation.md` |

模板:`assets/templates/AppLauncher.swift.template`、`assets/templates/Screen.swift.template`、`assets/templates/TestModeConfig.swift.template`。

## 1. 接手项目时先调查

1. 读取 `AGENTS.md`、`project.yml`(XcodeGen)或 `.xcodeproj`、`Package.swift`,确认 UITests target、scheme、已有 `.xctestplan`、部署版本与 Swift 语言模式。
2. 确认 UI 技术栈(SwiftUI / AppKit / UIKit)与是否存在 Lab 或 CLI 入口。没有 UI 的管线用 `pipeline-replay.md` 的方式测试。
3. 确认已有的 `accessibilityIdentifier` 命名与测试模式开关,沿用而不另起一套。
4. 缺少 Xcode、模拟器、真机或 Apple Intelligence 设备时,明确列为未验证项,不伪造结果。

## 2. 硬性规则

- **只走公开入口**:e2e 通过 UI 操作或 Lab CLI 驱动,不直接调用内部私有函数,也不跳过被测的管线环节。
- **测试模式双重保护**:测试分支只在 `#if DEBUG` 且存在 `-uiTesting` 启动参数时生效。Release 构建不得编译测试替身与测试入口,CI 中用符号检查验证(见 `test-mode-and-doubles.md`)。
- **系统能力全部替身化**:麦克风、屏幕录制、语音识别、翻译、语言包查询、权限状态都经协议注入;e2e 使用确定性替身或录制音频,不依赖真实权限弹窗的时序。
- **定位器**:只用 `accessibilityIdentifier`,格式 `<屏幕>.<元素>`(例如 `floatingCaption.translationToggle`)。禁止依赖文案、坐标、层级下标。
- **等待**:使用 `waitForExistence(timeout:)` 或 `XCTNSPredicateExpectation`。禁止 `sleep`、`Thread.sleep`、固定时长轮询。
- **断言**:断言结构、状态、数量与时延区间。不断言识别或翻译的具体文字,除非输入是替身返回的固定文本。
- **用例独立**:每个用例启动新进程,使用独立的临时数据目录;不共享可变全局状态,不依赖执行顺序。
- **不掩盖失败**:不通过删除断言、`XCTSkip` 无理由跳过、默认重试来让用例变绿。暂缓的用例必须写明原因与缺陷单号(见 `plans-and-ci.md`)。
- **隐私**:e2e 日志、报告与产物只含计数、时延、语言码与状态码,不含识别或翻译文本(见 `privacy-and-reports.md`)。

## 3. 实施流程

1. 先确定要覆盖的用户旅程与验收条款(来自设计文档或需求),每条验收对应至少一个 e2e 用例。
2. 为被测系统能力补协议与替身,在测试模式下通过 `AppLauncher` 注入。
3. 按 `Screens/` 写页面对象,再写 `Specs/` 中的用例;用例只调用页面对象,不直接查询元素。
4. 需要真实音频时,使用 `pipeline-replay.md` 的夹具与报告格式。
5. 把用例放入对应的 test plan(`Smoke` 或 `Full`),本地运行并检查 `.xcresult`。

## 4. 验证与交付

```bash
xcodebuild build-for-testing -scheme <App> -testPlan Smoke \
  -destination 'platform=macOS' -derivedDataPath build
xcodebuild test-without-building -scheme <App> -testPlan Smoke \
  -destination 'platform=macOS' -derivedDataPath build \
  -resultBundlePath build/Smoke.xcresult
xcrun xcresulttool get test-results summary --path build/Smoke.xcresult
```

项目已有统一入口(脚本、Makefile、mise、fastlane)时优先使用。

交付报告需包含:新增或修改的用例与对应验收条款、运行的 test plan 与 destination、通过与失败数量、未验证项(真机、屏幕录制真实权限、Apple Intelligence、性能基线)、以及需要人工确认的手动验收项。
