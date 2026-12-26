---
name: bob-game-assets
description: 基于 Bob(github.com/Bndrwe/bob, Bob-Pipe .pipe)的代码驱动 3D 游戏资产与同源 2D UI 图标生产管线规范:资产源码与引擎产物分离(assets_src/bob/ 与 .gdignore)、Z-up 米制接地、Low-Poly 每 part 单材质与 --scene 静态导出约束、人形骨架/weapon 挂点/多段 clips 动画与 decimate LOD、bob eval --json --full 自动化门禁、静态按材质合批(glb_merge.py)、GLB 特性边界、同源透明底 RGBA 图标渲染、Metal GPU 加速与 bob-mcp/bob-fbx 工作流。适用于程序化生成、评审或批产 Low-Poly 角色、建筑、模块化地形、道具模型及配套 UI 图标。非 Bob 资产管线或纯写实高模雕刻项目不需要加载。
compatibility: 需要本机安装 bob CLI(1.3+ 推荐,如 bob eval / bob spec / bob render)用于语法核对、门禁校验与导出;无 bob 二进制时仅可做静态评审并须报告未验证项。
---

# Bob 程序化 3D 游戏资产与同源图标规范

面向 `github.com/Bndrwe/bob` 的 Bob-Pipe(`.pipe`)代码驱动游戏资产管线,专为 Low-Poly、几何卡通、模块化地形/建筑套件、武器道具与轻量人形单位设计,并支持从同一份 `.pipe` 源码直出风格一致的 2D 透明底 UI 图标。本规范 100% 通用,不绑定具体游戏引擎或项目题材。

## 参考文件

路径相对本 Skill 目录,按任务按需读取,移植时携带整个目录:

| 主题 | 文件 |
| --- | --- |
| 目录布局、静态建模与 `--scene` 约束、人形骨架/挂点/动画/LOD 及朝向衔接 | `references/pipe-patterns-and-rigging.md` |
| `--json --full` 自动化门禁、批量脚本与静态合批、GLB 边界、同源 2D 图标与预览/MCP/FBX | `references/batch-icons-and-optimization.md` |
| 触发与约束评测用例 | `evals/evals.json` |

## 1. 调查目标项目与环境

1. 检查项目是否已有 `assets_src/bob/`、引擎模型目录(如 `assets/models/`)、UI 图标目录(如 `assets/ui/icons/`)及构建脚本,保留用户未提交改动。
2. 核对本机 `bob --version`、`bob devices`(Apple Silicon 默认启用 Metal GPU 光追)与 `bob spec [topic]`(如 `bob spec rig`、`bob spec cli`、`bob spec materials`),严禁凭记忆编造 Bob-Pipe 语法或 CLI 参数。
3. 确认目标游戏引擎(如 Godot 4 / Unity)的坐标系、面数预算与渲染器限制,避免把仅限 Bob 离线光追的特性误用于实时 `.glb`。

## 2. 硬性规则

### 源码与引擎产物分离
- `.pipe` 源码统一存放在 `assets_src/bob/`(`common/`、`units/`、`buildings/`、`terrain/`、`build_assets.sh`)并纳入 Git 管理。
- 导出的 `.glb` 输出到引擎资源目录(如 `assets/models/`),2D 透明底 PNG 输出到 `assets/ui/icons/`。引擎不直接读取 `assets_src/bob/`;Godot 项目应在 `assets_src/.gdignore` 放置空文件避免编辑器扫描源码目录。

### 坐标系、Low-Poly 与静态导出陷阱
- Bob-Pipe 为 **Z-up、米制(metres)、角度制(degrees)**;模型底座/双脚必须严格落在 **`z = 0`**(配合 `z0=0`、`align_z0(0)` 与 `assert grounded(part, z=0)` 校验)。
- 控制低模段数(`segs=6..12`、`icosphere(r, 1)` 或按需 `2`),统一调用 `flat()` 开启平直着色切面。
- **每 part 单材质原则**:每个顶层导出 part 仅绑定一种材质;不同颜色部件必须为独立命名的顶层 part;仅用于布尔切割或中间组装的变量必须以 **`_`** 开头(如 `_door_cutter`),避免被导出。
- **静态多部件必须加 `--scene`**:`bob eval --out f.glb` 默认仅导出最后一个顶层 part(或全部 `bind()` 到骨架的 part);静态多材质建筑/地形套件必须用 `--scene --out f.glb`,且其 `.pipe` 源码中**禁止声明预览用的 `light(...)` / `camera(...)`**,以免把灯光与相机节点写入游戏 `.glb`。

### 人形骨架、动画与 Godot 朝向衔接
- 多段动画脚本首行声明 `clips("idle_loop", "walk_loop", "attack", reload=1.4, once=["reload"])`:循环动作统一 **`_loop`** 后缀,自定义非内置片段显式指定秒数,单次自定义片段列入 `once=[...]`。
- 骨架使用 `skeleton("biped", size=1.7, names="humanoid", root=true, add=[("weapon", head, tail, "hand_r", "socket")])` 提供 Godot/Unity/VRM 兼容命名、地面根骨骼与右手武器挂点。
- 内置循环用 `cycle(rig, "idle"|"walk"|"attack")`(注意在 `clip` 分支中将 `"idle_loop"` 映射到 `"idle"`),自定义战术动作用 `pose(...)` + `keys(t, [...])` + `reach(...)`(防滑步);几何体在全部变形完成后再执行 `bind(p)`(头盔/眼睛等刚性配饰用 `bind(p, "head")`),按需用 `decimate(...)` 输出 `LOD0`/`LOD1`。
- Bob 人形骨架按面朝 **`-Y`** 建模,导出 `.glb`(glTF Y-up)后静止态面向 **`+Z`**;接入 Godot 4(`look_at()` 默认 `-Z` 朝前)时,在容器 `VisualRoot` 一次性设置 `rotation_degrees.y = 180.0` 对齐。

### 质量门禁、合批与 GLB 特性边界
- 每次导出前必须运行 `bob eval --json --full` 门禁:验证 `ok == true`、`warnings` 为空、闭合件 `watertight == true`、总 `tris` 在预算内、`bbox_min[2]` 贴合 `0`,并在脚本内编写 `assert grounded(...)`、`assert clearance(...)`、`assert size_z(...)`。
- 静态多材质 `.glb` 可在批产脚本中调用 Bob 上游仓库的 `python3 tools/glb_merge.py in.glb out.glb` 按相同材质合批降 Draw Call(仅限无需独立运动的静态部件,不破坏骨骼蒙皮或需单独旋转的节点)。
- **明确 GLB 边界**:程序化材质 `shader="brick"|"wood"|"marble"|"windows"|"alpine"|"ripple"`、`clearcoat_tex`、`fur()` 毛发草丝、`snow()`/`rain()`/`fog()` 大气效果**仅在 Bob 光追渲染器有效,不会导出到 `.glb`**;游戏 `.glb` 必须使用几何分色 + 纯色 PBR `mat("name", color="#rrggbb", roughness=..., metallic=...)`(或带 UV 贴图)。

### 同源 2D 图标与工具链
- 复用同一份 `.pipe` 几何资产,通过独立图标灯光/相机片段(如 stdin 拼接 `cat model.pipe common/icon_rig.pipe | bob eval --render out.png -`)与 `render(size=(256, 256), spp=32, transparent=true, ground=false)` 直出 RGBA 透明底 PNG(含 `clips(...)` 的角色脚本必须加 `--frames 1`;草稿可加 `--fast` 或 `--preview`;批量可用 `--out-dir` / `--ext png` / `--variant`)。
- 交互调参用 `bob view` / `bob-live`,AI Agent 交互式建模可接 `bob-mcp.py`(`spec`/`eval`/`render`/`inspect`),需要 `.fbx` 回退格式时配合 `bob-fbx` 从 `.glb` 转换。

## 3. 速查基线

| 维度 | 强制基线 |
| --- | --- |
| 源码与产物 | 源码放 `assets_src/bob/`(Godot 项目放 `assets_src/.gdignore`),产物放 `assets/models/` 与 `assets/ui/icons/` |
| 坐标与接地 | Z-up、米制、角度制;底座/双脚严格 `z = 0`,并用 `assert grounded(part, z=0)` 校验 |
| 静态多部件导出 | 必须 `--scene --out f.glb`,且源码中禁止出现 `light(...)` / `camera(...)` |
| 材质与着色边界 | 每 part 单材质、私有中间体 `_` 前缀、`flat()` 切面;纯色 PBR 导出 `.glb`,不依赖光追专属 `shader`/`fur`/`fog` |
| 骨骼与朝向衔接 | 首行 `clips(...)` + `names="humanoid", root=true` + `weapon` socket;导出静止态面向 `+Z`,Godot `VisualRoot` 转 `180°` |
| 门禁与同源图标 | `bob eval --json --full` 零报错零警告全闭合;透明底 RGBA PNG 图标复用同源几何,含 `clips` 脚本必加 `--frames 1` |

## 4. 实施流程

1. 编写静态建筑、地形或骨骼单位 `.pipe` 时,先读 `references/pipe-patterns-and-rigging.md`。
2. 搭建批量构建脚本、门禁检查、合批或同源 UI 图标渲染时,先读 `references/batch-icons-and-optimization.md`。
3. 所有新增或修改的 `.pipe` 都先过 `bob eval --json --full` 门禁,再导出 `.glb` 与透明底图标。

## 5. 验证与交付

```bash
# 1. 静态多部件门禁与 GLB 导出(无 light/camera)
bob eval --json --full --scene --out assets/models/watchtower.glb assets_src/bob/buildings/watchtower.pipe

# 2. 骨骼角色门禁与多段动画 GLB 导出
bob eval --json --full --out assets/models/musketeer.glb assets_src/bob/units/musketeer.pipe

# 3. 同源 2D 透明底 UI 图标(含 clips 脚本需 --frames 1)
cat assets_src/bob/units/musketeer.pipe assets_src/bob/common/icon_rig_unit.pipe \
  | bob eval --json --full --frames 1 --render assets/ui/icons/musketeer.png -
```

交付时报告:新增/修改的 `.pipe` 源码与导出产物路径、`bob eval --json --full` 的 `ok`/`warnings`/`watertight`/`tris`/`bbox_min` 实测摘要,以及未在目标引擎中实测的环节。接入 Godot 4 场景时可选配合 `godot-3d-standards`,任务与缺陷追踪可选配合 `dev-plans`,工具版本固定与统一任务入口(如 `doctor`、`assets:check`、`assets:build`、`check`)可选参考 `mise-standards`;以上均非独立安装前提。
