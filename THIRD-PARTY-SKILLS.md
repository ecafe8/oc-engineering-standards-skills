# 第三方推荐技能

本仓库自有技能之外的优秀第三方 Agent Skills 精选清单。

这些技能**不收录**在本仓库 `skills/` 目录中,也不能通过 `npx skills add ecafe8/oc-engineering-standards-skills` 安装;请按各条目给出的命令从原始来源安装,以获得持续更新。

## 收录标准

- 实测可用,安装方式明确。
- 许可证宽松(如 MIT),来源清晰可查。
- 维护活跃,或由框架/包官方随版本发布。
- 与本仓库自有技能职责不重复,或形成明确互补。

## 发现渠道

- `npx skills find [关键词]`:搜索技能注册表,`--owner <org>` 可按组织浏览。
- GitHub topic:[agent-skills](https://github.com/topics/agent-skills)。
- [TanStack Intent Registry](https://tanstack.com/intent/registry):随 npm 包发布技能的官方清单。

## 官方框架自带

由框架/库官方发布的技能,通常与包版本绑定,随包升级而更新。**不要复制进项目或本仓库**,以免版本漂移。

### TanStack AI Agent Skills

- 来源:[TanStack/ai](https://github.com/TanStack/ai) · [官方文档](https://tanstack.com/ai/latest/docs/getting-started/agent-skills)
- 许可证:MIT
- 适用场景:让 Agent 编写当前版本的 TanStack AI 代码(`chat()`、adapters、middleware、聊天持久化、Code Mode 等),或从 Vercel AI SDK 迁移、0.x 升级 1.0。
- 安装:

  ```bash
  # 全局安装 discovery skills(每台机器一次)
  npx skills add TanStack/ai -g --skill tanstack-ai --skill tanstack-ai-migration

  # 在项目根目录生成 任务 -> 技能文件 的映射(提交进仓库,团队共享)
  npx @tanstack/intent@latest install
  ```

- 注意事项:
  - 两层结构:discovery skills 负责"何时用、选哪个包";package skills 位于 `node_modules/<package>/skills/`,与已安装版本一致。
  - `npm update` 后技能自动更新;仅在新增带技能的包或刷新任务映射时重跑 `intent install`。
  - 覆盖 `@tanstack/ai`、`ai-persistence`、`ai-memory`、`ai-mcp`、`ai-sandbox`、`ai-code-mode`、`ai-skills` 等包,详见官方文档。
- 最近核实:2026-11

## 社区

### logo-design-skill

- 来源:[kaankiziltug/logo-design-skill](https://github.com/kaankiziltug/logo-design-skill)
- 许可证:MIT(1400+ 参考 logo 库仅供学习研究,商标相关限制见仓库 `TRADEMARKS.md`)
- 适用场景:logo、wordmark、monogram、app icon、favicon 的设计与重设计;SVG 工艺审计(16px、单色、对比度、竞品货架测试);生成品牌指南、演示板和完整图标套件。
- 安装:

  ```bash
  npx skills add kaankiziltug/logo-design-skill --skill logo-design
  ```

  Claude Code 也可用插件市场安装,其他 Agent 的手动安装方式见仓库 README。

- 注意事项:
  - 自带工具需要 Python 3.8+(仅标准库);PNG/ICO 导出依赖本地可用渲染器(cairosvg、rsvg-convert、Inkscape、Chromium 系浏览器等)。
  - 配合能查看图像的模型效果最佳:技能会把自己的 SVG 草稿渲染成 PNG 自检后再展示。
  - 含 1400+ 参考 SVG,体积较大;工作流在"概念检查点"停下,确认方向后才产出完整套件。
- 最近核实:2026-11

### lucian-uxui

- 来源:[Seokwoooo/lucian-uxui](https://github.com/Seokwoooo/lucian-uxui)(技能仓库) · [Seokwoooo/lucian-uxui-prompt](https://github.com/Seokwoooo/lucian-uxui-prompt)(画廊与数据源) · [在线画廊](https://lucianlabs.dev/uxui-prompt/)
- 许可证:MIT(移植元素时保留文件首行署名与许可注释)
- 适用场景:480 个零依赖交互 UI 元素库(80 个 essentials:登录按钮、cookie 横幅、定价、FAQ、AI prompt box、mention picker 等;200 个网站区块与动效;200 个界面部件),27 个分类,全部支持亮/暗主题、指针/触摸/键盘输入和 reduced motion。安装后让 Agent"使用 lucian-uxui 技能"搭建页面,它会搜索库、只拉取所选元素,并移植到 React/Next、Vue、Svelte、Astro 或原生 HTML,把 `--ux-*` 颜色 token 映射到项目主题;也支持按编号引用画廊元素(如 #056)。
- 与本仓库 `frontend-motion-standards`、`design-md` 互补:前者管动效规范与实现选择,后者提取项目设计 token;lucian-uxui 提供现成的交互元素样例与移植工作流。
- 安装:

  ```bash
  npx skills add Seokwoooo/lucian-uxui --skill lucian-uxui
  ```

  Claude Code 也可用插件市场安装(`/plugin marketplace add Seokwoooo/lucian-uxui`),其他 Agent 的手动安装方式见仓库 README。

- 注意事项:
  - 需要 Node.js 18+ 和访问 `lucianlabs.dev` 的网络;失败时回退 `raw.githubusercontent.com`,无 Node 时 Agent 可用 curl。脚本仅用标准库。
  - 数据为 CDN 静态文件:目录缓存 6 小时后按 ETag 重验证,元素按内容哈希缓存,离线时缓存仍可用;新增元素无需更新技能。CLI 只下载、不上传项目内容,可用 `LUCIAN_UXUI_BASE` 指向本地克隆或其他数据源。
  - 元素文案仅英/韩双语(默认英语,按站点语言选择),无中文;移植后需自行本地化文案。
- 最近核实:2026-12

### motion-prompt

- 来源:[ecafe8/motion-prompt](https://github.com/ecafe8/motion-prompt)(fork 自 [showheyohtaki/motion-prompt](https://github.com/showheyohtaki/motion-prompt),原作者 Shohei Ohtaki;fork 已将画廊/安装/数据源链接指向本仓库,并新增简体中文画廊) · [在线画廊](https://ecafe8.github.io/motion-prompt/)
- 许可证:MIT(使用元素代码时保留首行署名注释)
- 适用场景:命名动效词典与挑选工作流。11 个 pack、264 个命名效果(动效图形、运镜、UI 组件、落地页效果、照片风格、艺术风格、幻灯片图表等),每条附动态样例、一句话语义和提示词示例。安装技能后说"打开 motion-prompt 库",在画廊勾选并 Send to AI,Agent 按项目实现方式(Canvas、Remotion、CSS、After Effects、视频生成提示词)移植所选效果;也支持按编号直接引用(如 #012)。
- 与本仓库 `frontend-motion-standards` 互补:后者管动效规范与实现选择,motion-prompt 提供命名样例与参考代码。
- 安装:

  ```bash
  npx skills add ecafe8/motion-prompt --skill motion-prompt
  ```

- 注意事项:
  - 需要 Node.js 18+;脚本仅用标准库。数据源四级:fork Pages → fork raw → 上游两级兜底;数据本地缓存,可用 `MOTION_PROMPT_BASE` 指向本地克隆或其他数据源。
  - `pick` 会在 127.0.0.1 启动临时监听接收画廊挑选结果,不上传项目内容。
  - 画廊支持英/日/简体中文(语言按钮「简」);中文覆盖名称、含义、请求示例与 UI,spec/summary 无中文时回退英文。CLI 用 `--lang zh-Hans` 输出中文。名称清单另含繁体中文、西语。
- 最近核实:2026-12
