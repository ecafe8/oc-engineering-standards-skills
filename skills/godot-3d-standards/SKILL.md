---
name: godot-3d-standards
description: Godot 4 3D 游戏开发与架构规范:逻辑与视觉节点解耦(VisualRoot 契约、material_overlay / 实例 Shader 状态反馈、ObjectPool 回收清理)、米制与 -Z 朝向及整数网格模数、NavigationRegion3D 导航烘焙、AnimationPlayer/_loop 命名与 BoneAttachment3D 挂点、低模性能与移动端/Web/微信小游戏包体预算、.gitignore 保留 .import/.uid、纯 ASCII snake_case 命名及无头构建校验。适用于创建、重构、评审 Godot 4 3D 场景(.tscn)、GDScript(.gd)、角色/建筑/地形接入或导出配置。2D 纯像素项目或非 Godot 引擎项目不需要加载。
compatibility: 需要读取 Godot 4 项目文件(project.godot、*.tscn、*.gd、*.tres);运行脚本编译与资源完整性检查需要本机 Godot 4 可执行文件(--headless)。
---

# Godot 4 3D 游戏开发规范

为 Godot 4 3D 项目提供通用、可复用的场景架构、资产接入、动画反馈、性能预算与工程校验约束。不绑定具体玩法或题材;目标项目已有成熟约定时优先尊重现状,增量对齐本规范。

## 参考文件

路径相对本 Skill 目录,按任务按需读取,移植时携带整个目录:

| 主题 | 文件 |
| --- | --- |
| 逻辑与视觉解耦、状态反馈、对象池、坐标系与命名/Git 规范 | `references/scene-and-visual-decoupling.md` |
| 网格模数与导航烘焙、动画/挂点/打击反馈、面数与小游戏包体预算 | `references/navigation-animation-and-budget.md` |
| 触发与约束评测用例 | `evals/evals.json` |

## 1. 调查目标项目

1. 检查 `project.godot`(Godot 版本、渲染器 `Forward+` / `Mobile` / `Compatibility`、主场景、物理与导航层)、`AGENTS.md`、Git 状态与 `.gitignore`。保留用户未提交修改。
2. 梳理现有场景目录、逻辑基类(如 `UnitBase`、建筑/地形基类)、对象池实现与外部 `.glb` 模型导入目录,确认是否已有统一的网格模数与视觉挂载约定。
3. 确认目标发布平台(桌面、移动端、Web、微信小游戏等)以及本机可用的 Godot CLI 路径(如 `godot` 或 `/Applications/Godot.app/Contents/MacOS/Godot`)。缺少 Godot 二进制时仅做静态检查并明确报告未验证项。

## 2. 硬性规则

### 节点与代码解耦(`VisualRoot` 契约)
- 逻辑根节点(`CharacterBody3D` / `Node3D`)只负责碰撞体、`NavigationAgent3D`、`Area3D` 与业务状态;外部 `.glb` 模型场景统一作为子节点挂载在通用容器 `VisualRoot: Node3D` 下。
- **严禁**业务脚本硬编码 `$MeshInstance3D` 或直接改写 `material_override.albedo_color`,否则会破坏多部件模型、覆盖原有 PBR 材质,或因共享材质资源污染同类全部实例。
- 受击闪白/闪红、选中高亮、烧毁变暗等状态反馈必须封装在视觉辅助方法中:递归收集 `VisualRoot` 下所有 `MeshInstance3D`,优先使用共享 `material_overlay` 或 Godot 4 的 `set_instance_shader_parameter(...)`,不覆写原始材质。
- 对象池(`ObjectPool`)回收与复用节点时,必须清空全部 `material_overlay`、停止并释放残留 `Timer` / `Tween`、复位 `VisualRoot` 变换与动画状态。

### 3D 空间、比例与朝向
- 统一采用**米制(`1 unit = 1m`)**,角色脚底与建筑/地形底座锚点严格落在 **`Y = 0`**。
- 正前方统一朝向 **`-Z`**,匹配 Godot `Node3D.look_at(target, Vector3.UP)` 默认约定。若外部管线(如 Bob 导出的绑定角色 `.glb`)静止态面向 `+Z`,统一在 `VisualRoot` 设置 `rotation_degrees.y = 180.0` 一次性桥接,严禁在各业务移动或攻击脚本中散落反向 `look_at` 偏移。
- 地形块、高地台阶、城墙与建筑占地采用统一整数或半整数网格模数(如 `2m` / `4m` / `5m`),保障无碎缝拼接及 `NavigationRegion3D` 稳定烘焙。

### 动画、挂点与打击反馈
- 逻辑层只输出语义状态或信号,由视觉辅助方法驱动 `VisualRoot` 内自带的 `AnimationPlayer` / `AnimationTree`;白盒占位阶段缺少动画或节点时必须优雅降级,不得崩溃。
- 循环动画统一以 **`_loop`** 结尾(`idle_loop`、`walk_loop`、`run_loop`),让 Godot 导入器自动开启循环;单次动作(`attack`、`reload`、`die`)不加 `_loop`。
- 武器、盾牌与挂件特效优先通过 `BoneAttachment3D` 绑定至骨骼挂点(如 `weapon` socket);打击感结合轻量 `Tween`、短生命周期粒子与音效,并在节点回收或切换状态时终止旧 `Tween`。

### 性能、渲染兼容与包体预算
- Low-Poly + Flat Shading 风格优先采用几何分色 + 纯色 PBR 材质或极小调色板贴图,避免高分辨率漫反射/法线大图。
- 参考面数基线:普通同屏单位 **`500–1,500 tris`**,普通建筑 **`300–1,000 tris`**,大型装饰物按需提供 LOD;静态同材质网格合批以控制 Draw Call。
- 涉及移动端、Web 或**微信小游戏(4MB 首包限制)**时,优先按 `Compatibility` / `Mobile` 渲染器边界选型材质与光照(不依赖 Forward+ 独占特性),严控首包场景、字体、音频与模型体积,非首屏资产按分包或按需异步加载规划。

### 工程、Git 与命名规范
- `.gitignore` **必须保留 `*.import` 与 `*.uid` 入库**,保障资源 UID 引用与无头构建一致;仅忽略 `.godot/` 缓存、`export/` 产物及系统临时文件(`.DS_Store` 等)。
- 目录、`.tscn`、`.tres`、`.gd` 与资源文件统一纯 ASCII `snake_case`,GDScript `class_name` 使用 `PascalCase`;**严禁**路径或文件名出现反引号(`` ` ``)、空格、引号或非预期特殊字符。

## 3. 速查基线

| 维度 | 强制基线 |
| --- | --- |
| 尺度与锚点 | `1 unit = 1m`,模型脚底/底座落在 `Y = 0` |
| 前向与朝向桥接 | 逻辑正前 `-Z`;外部 `+Z` 资产仅在 `VisualRoot` 设 `rotation_degrees.y = 180.0` |
| 网格模数 | 统一整数或半整数模数(`2m` / `4m` / `5m`),与 `NavigationMesh` 参数匹配 |
| 动画命名 | 循环动作 `*_loop`(`idle_loop`、`walk_loop`),单次动作不加后缀(`attack`、`reload`、`die`) |
| 面数预算 | 同屏单位 `500–1,500 tris`,建筑 `300–1,000 tris`,大装饰按需 LOD |
| 跨端渲染与首包 | 移动端/Web/微信小游戏优先 `Compatibility` / `Mobile`,严格控制 4MB 首包并按需分包 |
| Git 与命名 | 保留 `*.import` 与 `*.uid` 入库;仅忽略 `.godot/` 与 `export/`;纯 ASCII `snake_case` 文件名 |

## 4. 实施流程

1. 涉及场景结构、材质覆盖、对象池或朝向桥接时,先读 `references/scene-and-visual-decoupling.md`。
2. 涉及导航烘焙、动画状态机、骨骼挂点、打击感或小游戏包体优化时,先读 `references/navigation-animation-and-budget.md`。
3. 搭建新单位或建筑时:先搭逻辑根节点 + 碰撞/导航 + `VisualRoot` 占位,再接入 `.glb`、设置朝向桥接与动画/挂点绑定,最后补齐状态反馈与对象池复位逻辑。
4. 新增或重命名资源后,核对 `.import` / `.uid` 同步跟踪且无非法文件名。

## 5. 验证与交付

变更完成后,优先运行无头加载检查脚本编译、UID 与场景引用无报错:

```bash
godot --headless --path <project_dir> --quit
```

若项目存在自动化测试(如 GUT / GdUnit4)或自定义导出校验脚本,一并执行。交付时报告:修改的场景/脚本/配置、朝向与面数预算核对结果、实际执行的命令与输出,以及因缺少引擎或目标设备导致的未验证项。

任务跟进与缺陷记录可选配合 `dev-plans`,程序化 3D 模型与同源 UI 图标生产可选配合 `bob-game-assets`,工具版本固定与统一任务入口(如 `doctor`、`assets:check`、`assets:build`、`check`)可选参考 `mise-standards`;以上均为可选补充,不构成独立安装本 Skill 的前提。
