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

### ffmpeg-skill

- 来源:[kajisho5/ffmpeg-skill](https://github.com/kajisho5/ffmpeg-skill) · [网站](https://kajisho5.github.io/ffmpeg-skill/)
- 许可证:MIT
- 适用场景:本地视频后期引擎。41 个类型化 FFmpeg 工具(剪切/拼接/去静音/时长与画幅适配/字幕与 karaoke/叠加/防抖/降噪/HDR→SDR/音频清理与 EBU R128 响度/多机位同步/平台导出模板),固定工作流 probe → 尽可能无损编辑 → check → verify(联系表供 Agent 自检);附 MCP server 与本地 review page(支持中文)。无云、无 API key,素材不出本机。
- 安装:

  ```bash
  npx ffmpeg-skill setup   # 一步装 skill + FFmpeg + doctor 自检
  # 或仅装 skill:
  npx skills add kajisho5/ffmpeg-skill --skill ffmpeg-skill
  ```

- 注意事项:
  - 需要 PATH 上有 ffmpeg/ffprobe、Python 3.10+(仅标准库);setup 安装器需 Node 16+。
  - 语音转字幕(`--transcribe`)可选依赖本地语音引擎(faster-whisper 等),音频不上传;不装引擎其余功能照常。
  - 不覆盖源文件;MCP 默认列 12 个核心工具,`FFMPEG_SKILL_MCP_FULL=1` 列全 41 个。
  - 生态分工:本仓库是"手"(执行与测量),剪辑决策由调用方负责;与下一条 video-editing-skill 组成"引擎 + 类型化执行层"。
- 最近核实:2026-12

### video-editing-skill

- 来源:[kajisho5/video-editing-skill](https://github.com/kajisho5/video-editing-skill)
- 许可证:MIT
- 适用场景:确定性、可验证的类型化剪辑执行层。接收 request JSON(sources/operations/outputs),校验后建操作图与源→时间线精确映射,把每步编译为 ffmpeg-skill 的类型化调用,在 workspace 边界内执行,验证输出并报告完整 provenance(sha256、probe、实际命令)。支持 TRIM/CUT/CONCAT(含转场与 stinger)/SPEED/FIT/FILL/RESIZE/OVERLAY/ROTATE/FREEZE/REVERSE/IMAGE_INSERT/CROP/CONDENSE/PUNCH_IN。不做决策、无 LLM、不接受 raw ffmpeg 命令或 filter 字符串。
- 安装:

  ```bash
  git clone https://github.com/kajisho5/video-editing-skill.git
  pip install -e video-editing-skill   # 提供 video-editing CLI
  npx skills add kajisho5/video-editing-skill   # 安装根 SKILL.md
  ```

- 注意事项:
  - 依赖上一条 ffmpeg-skill 的 checkout(≥0.10.0,经 `VIDEO_EDITING_FFMPEG_SKILL_DIR` 或默认路径定位)与 ffmpeg/ffprobe;Python ≥3.9,仅标准库。
  - 工作流:`doctor` → `validate`/`plan`(dry run,不写媒体)→ `run`;失败给分类错误码,不留半成品文件。
  - 不做剪辑决策、转录、字幕、调色或音频母带(属生态其他 skill);OVERLAY 仅静态图,视频层属 motion-graphics-skill。
- 最近核实:2026-12

### emilkowalski/skills

- 来源:[emilkowalski/skills](https://github.com/emilkowalski/skills) · [技能说明与示例](https://aiforui.dev/skills)
- 许可证:MIT
- 适用场景:面向设计师和工程师的界面打磨技能集(17 个),按需挑选:
  - 动效:`emil-design-eng`(主技能)、`animate-expo`、`improve-animations`(评审/审计/查漏/删减/打断/性能)、`choreograph`、`gestures`、`animation-vocabulary`、`apple-design`
  - 界面质量:`break-ui`(极端数据压测)、`fix-layout-shift`、`mobile-native`
  - 流程与选型:`prototype`、`ui-research`、`pick-ui-library`、`learn-taste`、`ask-emil`(技能导航)、`ask-sonner`
  - 语言:`write-swift`
- 与本仓库 `frontend-motion-standards`、`apple-app-standards` 有部分重叠:自有技能提供工程规范,本条侧重作者的设计判断与专项工作流。
- 安装:

  ```bash
  npx skills@latest add emilkowalski/skills                           # 交互式选择
  npx skills@latest add emilkowalski/skills --skill emil-design-eng   # 只装指定技能
  ```

  Claude Code 也可用插件市场安装(`/plugin marketplace add emilkowalski/skills`,再 `/plugin install emil@emilkowalski`)。

- 注意事项:
  - `ask-emil`、`learn-taste`、`pick-ui-library`、`prototype` 设置了 `disable-model-invocation`,需手动调用,不会自动触发。
  - `pick-ui-library` 按作者个人偏好推荐库,引入前仍应以项目现有技术栈为准。
  - 从旧版升级时,部分技能已合并,需移除旧副本,见仓库 README。
- 最近核实:2026-12
