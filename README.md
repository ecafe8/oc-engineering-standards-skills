# AI Agent Engineering Standards Skills

面向 AI Agent 的工程规范技能集合，覆盖 TypeScript、React、Next.js、移动端、后端、Cloudflare、端到端测试、Python 工具链、Monorepo 初始化、游戏开发（Godot 4 3D、Bob 程序化 3D 资产与极限品质爬山优化）、开发跟进文档、文档站编写和参考仓库管理。

## 技能列表

| 技能 | 适用场景 |
| --- | --- |
| `typescript-standards` | TypeScript/JavaScript 通用编码规范、类型安全、命名、目录职责、错误处理、测试和格式化 |
| `react-frontend-standards` | React + TypeScript 前端项目、Tailwind CSS、Jotai、React Query、共享 UI 组件和 API 约定 |
| `frontend-motion-standards` | Web 前端动效词典、微交互设计、实现选择、无障碍、性能和兼容性 |
| `nextjs-standards` | Next.js App Router、路由组、布局、Proxy、API Routes、Server/Client Components 和 Jotai |
| `expo-router-standards` | Expo Router 应用、文件路由、深链接、平台专用模块和移动端构建校验 |
| `taro-weapp-standards` | Taro 微信小程序、页面组织、app 配置、WXSS 兼容性和小程序构建校验 |
| `apple-app-standards` | iOS、iPadOS、macOS、watchOS 原生 Swift/SwiftUI 应用、HIG 与 Liquid Glass、iPhone Duo 折叠屏适配、兼容性、系统 API、Apple Intelligence、Lint、测试与自动化测试、隐私与发布、macOS 官网分发与 Sparkle 更新 |
| `apple-app-e2e-standards` | Apple 平台原生应用端到端测试：测试分层与边界、XCUITest 页面对象与定位器、测试模式双重保护与系统 API 替身、音频/管线回放 e2e、`xctestplan` 分层与 CI 门禁、隐私与脱敏报告 |
| `hono-backend-standards` | Hono + TypeScript 后端、JWT、安全、API 契约、错误处理、Drizzle、日志和 Bun 测试 |
| `tanstack-cloudflare-standards` | TanStack Start + Cloudflare Workers、文件路由、Server Functions、Vite 和 Worker 配置 |
| `web-e2e-standards` | Playwright 端到端测试:专用测试数据库、外部依赖 stub 与真实服务切换、登录 fixture、web-first 断言、写入/审批不变量与提交前检查 |
| `design-md` | 从项目源码或公开网站 URL 生成规范化 `DESIGN.md`，提取设计 token、配色、字体、间距、主题与组件样式 |
| `dev-plans` | 开发计划、任务清单、界面/组件/设计附件、决策与修订、缺陷跟进、延后登记簿、规则与经验沉淀、术语表维护及完成归档 |
| `help-docs-authoring` | 端到端编写与维护 MDX 帮助中心文档站：按模板写作、真实应用截图脱敏与转 webp、SVG 流程图生成与 lint、manifest 同步与提交检查 |
| `reference-repos` | 将外部 Git 仓库以只读方式克隆到项目 `references/` 目录并保持同步，包含清单登记、只读保护、校验与 submodule 迁移 |
| `mise-standards` | mise 工具版本、环境变量、任务、锁文件及本地/CI/容器统一入口 |
| `uv-standards` | uv Python 项目与 workspace 的依赖、锁文件、解释器和虚拟环境维护 |
| `monorepo-bootstrap` | 使用 mise、Bun 和 uv 初始化或维护 TypeScript + Python 多语言 Monorepo |
| `godot-3d-standards` | Godot 4 3D 游戏开发规范：VisualRoot 视觉解耦、状态反馈与对象池清理、米制与 -Z 朝向及整数网格模数、导航烘焙、动画与骨骼挂点、面数/渲染器/微信小游戏首包预算、Git 与纯 ASCII 命名 |
| `bob-game-assets` | 基于 Bob（Bob-Pipe `.pipe`）的代码驱动 3D 游戏资产与同源 2D 透明底 UI 图标生产管线：源码分离、Low-Poly 与 `--scene` 约束、人形骨架/动画/LOD、质量门禁、静态合批与 GLB 边界 |
| `game-quality-hill-climb` | 游戏极致品质长期执行与通宵爬山优化规范：前置交互式全量资源显示库与回滚标签、固定种子多机位截图/录像/指标评测套件、参考图极致色彩还原、8 大 AAA 质感维度与“卧槽”亮点、强制 3 人隔离严苛评审（14 项绝对打分）及 10 步反局部最优单向棘轮闭环 |

## 第三方推荐技能

本仓库之外的优秀第三方技能(官方框架自带、社区通用)见 [THIRD-PARTY-SKILLS.md](./THIRD-PARTY-SKILLS.md)。它们不收录在本仓库 `skills/` 目录中,请按清单中的命令从原始来源安装。

## 安装

使用 `npx skills add` 安装本仓库的技能：

```bash
npx skills add ecafe8/oc-engineering-standards-skills
```

安装指定技能：

```bash
npx skills add ecafe8/oc-engineering-standards-skills --skill typescript-standards
npx skills add ecafe8/oc-engineering-standards-skills --skill mise-standards
```

安装后，AI Agent 会根据当前项目使用的技术栈和任务内容自动加载匹配的技能。每个 Skill 都应可单独安装；请保留所选 Skill 目录中的 `SKILL.md`、`references/`、`scripts/` 和 `evals/`（若存在）。跨 Skill 提及只作为可选补充，不是运行前提。

## 使用方式

技能会在以下场景提供规范约束：

- 创建或修改 TypeScript/JavaScript 代码
- 开发 React、Next.js、Expo、Taro 或 TanStack Start 应用
- 设计、实现或评审前端动效、页面过渡、加载反馈、滚动效果和微交互
- 开发 iOS、iPadOS、macOS、watchOS 原生应用(Swift、SwiftUI、Xcode)
- 新增、修改或评审 Apple 原生应用端到端测试（XCUITest 页面对象、测试模式与系统 API 替身、音频/管线回放 e2e、`xctestplan` 与 CI 门禁）
- 开发 Hono 后端 API
- 新增、修改或评审 Playwright e2e 用例及其支撑代码(配置、fixtures、support)
- 管理 mise/uv 工具链，初始化 TypeScript + Python Monorepo
- 创建和维护开发计划、任务清单、决策记录、缺陷跟进、延后登记簿、规则/经验文档与术语表
- 编写或维护 MDX 帮助文档、采集并脱敏界面截图、绘制与校验 SVG 流程图
- 将外部仓库以只读参考方式引入 `references/`、同步更新、校验只读状态或迁移旧 submodule
- 进行代码重构、架构设计或代码评审
- 修改路由、构建配置、别名、认证、数据库或部署配置
- 从项目源码或公开网站 URL 提取设计系统并生成 `DESIGN.md`
- 开发、重构或评审 Godot 4 3D 场景、脚本、导航/动画接入与跨端/小游戏包体预算
- 使用 Bob（`.pipe`）程序化生产 Low-Poly 3D 角色、建筑、模块化地形及同源 2D 透明底 UI 图标
- 对 2D/3D 游戏项目执行长期/通宵画质、手感、音频与沉浸感爬山打磨、建立资源显示库与多机位评测套件并组织 3 人隔离严苛评审

框架专用技能会在确认项目使用对应框架后生效，不会将某个框架的目录或 API 约定错误应用到其他项目。

## 技能依赖关系

```text
typescript-standards
├── react-frontend-standards
│   ├── nextjs-standards
│   ├── expo-router-standards
│   ├── taro-weapp-standards
│   └── tanstack-cloudflare-standards
└── hono-backend-standards
```

TypeScript/React 相关技能按此关系叠加规范。`apple-app-standards`、`apple-app-e2e-standards`、`frontend-motion-standards`、`dev-plans`、`help-docs-authoring`、`reference-repos`、`mise-standards`、`uv-standards`、`monorepo-bootstrap`、`design-md`、`web-e2e-standards`、`godot-3d-standards`、`bob-game-assets` 和 `game-quality-hill-climb` 可独立使用；其中 `apple-app-e2e-standards` 可与 `apple-app-standards` 配合使用，它们之间的交叉引用仅为可选补充，不是安装或运行前提。

`monorepo-bootstrap` 在适用时可补充参考 mise 和 uv 维护规范，但自身包含初始化双工作区所需的核心指引。每个 Skill 的参考文件均随其目录存放，并通过相对路径引用。

## 目录结构

```text
skills/
├── typescript-standards/
├── react-frontend-standards/
├── frontend-motion-standards/
├── nextjs-standards/
├── expo-router-standards/
├── taro-weapp-standards/
├── hono-backend-standards/
├── apple-app-standards/
├── apple-app-e2e-standards/
├── tanstack-cloudflare-standards/
├── web-e2e-standards/
├── dev-plans/
├── help-docs-authoring/
├── reference-repos/
├── mise-standards/
├── uv-standards/
├── monorepo-bootstrap/
├── design-md/
├── godot-3d-standards/
├── bob-game-assets/
└── game-quality-hill-climb/

templates/
└── docs/                 # 可选参考的 Vite + React + MDX 双语文档站骨架示例
```

每个技能目录都包含 `SKILL.md`，可选包含 `references/`、`scripts/` 和 `evals/`。单独安装时应保留所选技能目录整体，以一并获取它的参考文档和资源。

根目录 `templates/docs/` 为可选参考的 Vite + React + MDX 双语文档站骨架示例（如配合 `help-docs-authoring` 搭建文档站时参考），并非安装或使用任何 Skill 的前提，详见 [templates/docs/README.md](./templates/docs/README.md)。

`design-md` 额外采用渐进式披露结构：`references/` 按源类型拆分参考文档（项目模式、URL 模式、URL 采集协议），`scripts/` 提供可选的能力探测、页面采集与规范校验脚本，`evals/` 提供评测用例。这些脚本是加速器而非前置条件，每个脚本能力都有对应的手工步骤，因此该技能在没有 shell 的 Agent 环境中同样可用。

## 设计原则

- 优先遵循项目已有的技术栈、脚本、目录结构和工具配置。
- 采用 TypeScript、类型安全、模块化和单一职责设计。
- 使用清晰的错误处理、统一的 API 契约和安全边界。
- 修改完成后运行项目已有的类型检查、Lint、测试和构建命令。
- 不凭空假设框架配置、包管理器命令或部署环境。

## 贡献

新增或修改技能时，请确保：

- 技能名称使用 kebab-case。
- `SKILL.md` 包含有效的 `name` 和 `description` 元数据。
- 明确说明适用范围，避免与其他技能职责重复。
- 示例代码与规范保持一致。
- 中文规范文档使用清晰自然的中文表述；代码标识符、配置键名、命令及明确要求英文的 canonical 产物使用 ASCII。
- 第三方推荐技能在 `THIRD-PARTY-SKILLS.md` 中维护，需满足其收录标准；不要将第三方技能文件复制进本仓库。

## 许可证

本项目基于 [MIT License](./LICENSE) 发布。
