# macOS 注意事项

- **原生体验**:不是放大的 iPad App。使用 `NavigationSplitView` 侧边栏、工具栏、菜单、多窗口、右键菜单与键盘快捷键。
- **场景**:`WindowGroup`(主窗口,可多开)、`Window`(单例窗口)、`Settings`(偏好设置,Cmd+,)、`MenuBarExtra`(菜单栏 App)、`DocumentGroup`(文档 App)。
- **菜单与命令**:`.commands { CommandGroup / CommandMenu }`;所有常用操作有菜单项与快捷键;使用 `@FocusedValue` 让菜单作用于当前窗口。
- **窗口**:设置 `defaultSize`、`windowResizability`、`.frame(minWidth:minHeight:)`;恢复窗口状态;`.windowToolbarStyle` 匹配内容。
- **输入**:鼠标悬停、右键、拖放、全键盘访问、触控板手势;表格用 `Table` 支持排序、多选。
- **控件尺寸**:macOS 控件更紧凑,使用 `.controlSize`;不要沿用 44pt 触控尺寸导致界面稀疏。
- **App Sandbox**:Mac App Store 必须开启沙盒;文件访问通过 `fileImporter`/打开面板并使用安全作用域书签持久化;仅申请必要的 entitlements。
- **Hardened Runtime 与公证**:App Store 外分发需 Developer ID 签名 + Hardened Runtime + `notarytool` 公证 + staple。
- **分发与更新**:默认通过官网以 Developer ID 分发,使用 Sparkle 2 自动更新,菜单提供"检查更新…",设置中提供自动检查开关;同时上 Mac App Store 时,商店 target 不得包含 Sparkle。详见 `../macos-distribution.md`。
- **生命周期**:关闭最后一个窗口时是否退出需明确;支持 App 在无窗口时响应 Dock 点击重新打开。
- **AppKit 桥接**:缺少能力时使用 `NSViewRepresentable`/`NSHostingView`;AppKit 代码限定在 macOS 专用文件中。
- **架构**:构建 Universal 二进制,除非最低版本只支持 Apple 芯片。
- **登录项/后台**:使用 `SMAppService`,不用旧的 helper 方式。
- **测试**:`-destination 'platform=macOS'`;多窗口、深浅色、窗口最小尺寸、全键盘操作。

## 菜单栏应用(.accessory)与设置激活

- 无 Dock 图标的 `.accessory` 菜单栏应用在点击「设置…」调用 SwiftUI `openSettings()` 前,**必须先调用 `NSApp.activate()`**,否则设置窗口会被压在其他前台应用窗口后方无法浮出。
- `MenuBarExtra` 状态栏图标必须提供清晰的 `.accessibilityLabel`,便于 VoiceOver 与键盘导航识别。

```swift
Button("设置…") {
    NSApp.activate()
    openSettings()
}
```

## 悬浮面板(NSPanel)交互与小尺寸保护

- 使用 `.titled` + `.fullSizeContentView` 构建无边框感自定义 SwiftUI 悬浮 `NSPanel`(如 `FloatingPanel`)时:
  - 显式隐藏三个标准窗口按钮(`standardWindowButton(.closeButton)` / `.miniaturizeButton` / `.zoomButton` 设为 `isHidden = true`),避免标题栏交通灯穿透自定义浮层。
  - 配置 `becomesKeyOnlyIfNeeded = true`,避免悬停或显示时抢夺宿主应用焦点。
  - 同时在 `NSPanel.cancelOperation(_:)` 与 SwiftUI `.onExitCommand` 响应 `Esc` 隐藏面板,覆盖面板为 key 与 SwiftUI 焦点态两条路径。
- 当悬浮窗允许紧凑最小尺寸(如 `320×90`)且主内容支持大范围字号调节(如 `36–40pt`)时,空态引导与错误横幅(Banner)的字号必须与正文字号解耦并封顶(如 `12–14pt`),配合有限行截断(`.lineLimit(...)`)或 `ScrollView`,避免最小窗口下文本溢出或挤掉操作控件。

## 分组设置表单(.formStyle(.grouped))状态与错误归属

- 在 `.formStyle(.grouped)` 设置页同时管理多类异步资源(如「语音识别语言包」与「翻译语言包」)时,每类资源必须在**各自带明确标题的 `Section` 内**就地展示状态与错误提示;严禁用无标题 `Section` 把错误提示紧贴在另一分组下方造成视觉错归。
- 错误状态须按「资产类别 + 目标语言/语言对」作用域绑定,在该资产变为就绪(`.installed`)或用户切换目标语言/语言对时自动清除陈旧错误。
