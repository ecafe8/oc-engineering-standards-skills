# XCUITest 端到端规则

## 目录与命名

```
UITests/
  Support/
    AppLauncher.swift        启动参数、环境变量、数据目录
    Waiters.swift            通用等待扩展
  Screens/
    <Screen>Screen.swift     页面对象,每屏一个 struct
  Specs/
    <域>/<行为>Tests.swift   用例文件,一个行为一个文件
  Fixtures/                  静态资源(JSON 样例、截图基线说明)
```

- 用例类继承 `XCTestCase`(XCUITest 基于 XCTest),名称 `<行为>Tests`。
- 测试方法名描述行为:`test_权限被拒时显示引导页`(英文命名,中文描述放在注释或报告中,遵循项目已有约定)。
- 用例文件不超过一个主要行为;共享逻辑放进 `Support/` 或 `Screens/`。

## 启动与测试模式

- 每个用例在 `setUp` 中创建新的 `XCUIApplication`,通过 `AppLauncher` 设置参数与环境,然后 `launch()`。
- `tearDown` 调用 `app.terminate()`,失败时附加产物(见下文)。
- 场景由环境变量选择,例如 `E2E_SCENARIO=languagePackMissing`、`E2E_SPEECH=replay`、`E2E_TRANSLATOR=stub`。不要为每个用例写一套启动代码。
- 数据目录:`E2E_DATA_DIR` 指向每个用例独立的临时目录,启动时由 App 清空。

模板见 `assets/templates/AppLauncher.swift.template`。

## 页面对象

- 每屏一个 `struct`,持有 `XCUIApplication`,暴露**动作**与**断言**,不暴露原始 `XCUIElement` 给用例。
- 元素通过计算属性按 identifier 查询,例如 `app.buttons["floatingCaption.translationToggle"]`。
- 动作返回下一屏的页面对象(或 `Void`),便于链式书写。
- 页面对象内部使用 `XCTContext.runActivity(named:)` 包裹关键动作,便于在 `.xcresult` 中定位步骤。

模板见 `assets/templates/Screen.swift.template`。

## 定位器

- 只用 `accessibilityIdentifier`。命名 `<屏幕>.<元素>`,全小写驼峰段,与 `apple-app-standards/references/naming.md` 一致。
- 同一 identifier 不得在两个屏幕重复使用。
- 列表项使用稳定业务 ID 拼接,例如 `history.row.<id>`,不用下标。
- 在 `Support/` 中维护 identifier 常量,产品代码与测试共用同一份常量文件(放在共享模块中,避免两边拼写不一致)。

## 等待

- 元素出现:`element.waitForExistence(timeout: 5)`。
- 状态变化:`XCTNSPredicateExpectation(predicate: NSPredicate(format: "exists == true"), object: element)` 配合 `wait(for:timeout:)`。
- 字幕或翻译更新:等待 identifier 对应的 `value` 变化,不等待固定时长。
- 超时统一用 `Support/Waiters.swift` 的常量,例如 `Timeout.short = 3`、`Timeout.long = 15`,写在一个地方便于调整。

## 权限与系统弹窗

- iOS / iPadOS / watchOS 模拟器:用 `xcrun simctl privacy <udid> grant|revoke|reset <service> <bundle-id>` 在用例前预置。
- macOS 屏幕录制、辅助功能等 TCC 权限**无法通过 `simctl` 预置**,在 UI e2e 中由替身返回权限状态,真实授权路径归入手动验收(L4)。
- 必须出现系统弹窗的用例,使用 `addUIInterruptionMonitor` 处理;不要依赖弹窗出现的时机。
- 权限被拒、受限、未决定三种状态各有至少一条用例。

## macOS 注意事项

- 悬浮面板(`NSPanel`)与菜单栏额外项不一定出现在 `app.windows` 中,查询前先实测层级,必要时使用 `app.descendants(matching: .any)` 并按 identifier 过滤。未实测前在报告中标注"待验证"。
- 焦点与"不抢焦点"类要求无法仅靠 XCUITest 可靠判断。可以在测试模式下记录前台应用变化,但真实验证归入 L4 手动清单。
- 窗口尺寸用 `app.windows.firstMatch.frame` 读取,断言相对关系,不断言绝对像素。

## 失败产物

- 失败时附加截图与 UI 层级:`XCTAttachment(screenshot: app.screenshot())` 与 `app.debugDescription`,`lifetime = .deleteOnSuccess` 或仅失败保留。
- 不把包含界面文本的截图作为默认 CI 产物上传;若项目需要,在 `privacy-and-reports.md` 的例外条款下记录理由。
- 结果统一写入 `.xcresult`,CI 上传该目录。

## 无障碍

- Smoke 计划每个主屏执行一次 `try app.performAccessibilityAudit()`。
- 审计失败视为功能缺陷,不通过忽略审计类型来通过(确需忽略时写明原因与缺陷单号)。
