---
name: animate-icons
description: 基于 motion/react 的通用动态图标用法与构建规范:MotionIconRef(startAnimate/startNormal)ref 驱动、无 ref 悬停驱动、常挂载隐藏策略、variants 与 svg 约定、可复用组件模板。适用于在任意 React 项目中新增或使用动态图标、为 AI 工作态或异步状态添加动态图标指示;只要提到动态图标、animate icon、motion icon、AI 状态图标就加载本 skill。
---

# Animate Icons 动态图标规范

基于 `motion/react` 构建的双模式动态 SVG 图标规范(支持 **ref 业务状态驱动** 与 **无 ref 悬停驱动**),适用于任意 React / Next.js / TanStack Start 项目。

## 目录与导入约定(适配项目既有结构)

不写死固定路径,遵循所在仓库既定的组件与工具目录:

- **Monorepo 共享 UI 包**:放入 `<ui-package>/src/components/animate-icons/<kebab-name>/index.tsx`,经包导出路径导入(如 `@repo/ui/components/animate-icons/<kebab-name>` 或 `@workspace/ui/...`)。
- **独立单应用仓库**:放入 `src/components/animate-icons/<kebab-name>/index.tsx`,经项目路径别名导入(如 `@/components/animate-icons/<kebab-name>`)。
- **类型与工具**:`MotionIconRef` 放在项目既定类型目录(如 `types/icon.ts`),导入时**使用 `import type`**;类名合并复用项目既有的 `cn` 工具函数。
- **命名约定**:目录 `kebab-case`(AI 语义图标可用 `ai-*` 前缀,通用图标按语义命名如 `sparkles`、`pen-line`),组件导出 `PascalCase` 并以 `Icon` 结尾(如 `AIPenLineIcon`、`SparklesIcon`)。
- **语义优先**:优先选用语义贴合场景的图标(写作、语音、搜索、视频等),避免所有状态都用同一个通用图标凑合。

## 两种驱动模式

1. **ref 驱动(业务状态指示)**:传入 `ref: RefObject<MotionIconRef | null>`,随业务状态变化调用 `startAnimate()` / `startNormal()`。
2. **悬停驱动(装饰 / 可交互触发器)**:不传 `ref`,组件内部 `onMouseEnter` / `onMouseLeave` 自动启停动画;一旦传入 `ref`,悬停逻辑自动让位(`if (ref) return`)。

## 状态接入规范

完整示例见 `templates/status-indicator-usage.tsx`,核心要点:

- **图标必须常挂载,空闲用 `hidden` 类隐藏,禁止条件挂载**。条件挂载时,同帧 `useEffect` 中的 `controls.start()` 会落在 motion 订阅建立之前,导致动画静默不启动(表现为"图标出现了但不动")。
- 在 `useEffect` 中根据状态调用 `startAnimate()` / `startNormal()`,不要在 `setState` 同一事件回调里直接调用 ref。
- **颜色走 `currentColor`**:外层容器使用项目语义色 token(如 `text-primary`、`text-accent`、`text-muted-foreground`),禁止在 SVG 内硬编码色值。
- **尺寸随字号缩放**:新图标 SVG 使用 `width="1em" height="1em"`,通过外层字体大小或容器类名控制尺寸。
- **非交互场景覆盖指针样式**:默认容器含 `cursor-pointer`(适配悬停触发器),纯状态指示场景传入 `className="cursor-default"` 覆盖,避免误导用户可点击。
- **无障碍**:状态容器保留 `aria-live="polite"`;图标 SVG 内提供 `<title>` 说明名称。若搭配文字扫光等动效,需在 `prefers-reduced-motion: reduce` 下退化为静态语义色。

## 模板文件

本 skill 目录下的 `templates/` 提供可直接复制到目标仓库的起点文件(按项目别名调整 `cn` 与 `MotionIconRef` 导入路径):

- `templates/motion-icon-ref.ts` — `MotionIconRef` 接口定义
- `templates/animate-icon.tsx` — 标准双模式动态图标组件骨架(含 tween 多关键帧循环与 `d` 形变初始化说明)
- `templates/status-indicator-usage.tsx` — 业务加载态常挂载接入示例

## 动画手法与硬性避坑

- **两态完备**:`normal` 必须是完整可读的静态图标(停止后不残缺);`animate` 用 keyframes 数组循环。
- **常用手法**:位移/旋转 keyframes(运笔、摆动)、`pathLength` 描线(书写/加载)、`d` 形变(声波条)、`motion.g` 分组旋转、`opacity` 闪烁(星芒)。
- **循环与回位**:循环动画用 `tween` + `repeat: Infinity`;一次性弹性回位才用 `spring`。多分组建议同周期(`0.8s–2s`),用 `delay` 错开相位。
- **`spring`/`bounce` 只支持两个关键帧**:多关键帧数组(`[a, b, c]`)**必须**使用 `tween`(`ease`),若写 `type: "spring"` 或 `bounce` 会在 `start()` 时抛出运行时错误,并中断同批后续图标启动。
- **`d` 属性形变必须初始化**:含 `d` keyframes 的图标在挂载时于 `useEffect` 中调用一次 `controls.start("normal")` 初始化 motion value;否则首次 `start("animate")` 从 `undefined` 插值,控制台报 `<path> attribute d: … "undefined"`。
- **幅度克制**:状态图标是提示不是表演,位移 `1–3px`、旋转几度即可(描线类除外)。
- **SVG 风格二选一**:线性图标用 `stroke="currentColor" fill="none"`(`viewBox="0 0 24 24"`),或实心图标用 `fill="currentColor"`,均靠 `currentColor` 继承颜色。
- **零额外依赖**:只依赖 `motion/react` 与项目已有的 `cn` 工具。

## 检查清单

- [ ] `normal` / `animate` 两态均完整,ref 驱动与悬停驱动均正常工作
- [ ] 状态指示场景常挂载 + 空闲 `hidden`,未条件挂载
- [ ] 颜色使用 `currentColor` + 语义 token,无硬编码色值;非交互处传 `cursor-default`
- [ ] 多关键帧循环使用 `tween`,未误用 `spring` / `bounce`;含 `d` 形变已做 mount 初始化
- [ ] 目录 `kebab-case`、导出 `*Icon`、SVG 含 `<title>` 无障碍名称
- [ ] 仓库 lint 与类型检查通过
