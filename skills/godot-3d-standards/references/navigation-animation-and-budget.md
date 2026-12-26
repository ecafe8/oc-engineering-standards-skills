# 网格模数与导航烘焙、动画与打击反馈、性能与包体预算

本参考文档覆盖模块化网格与 `NavigationRegion3D` 烘焙参数、动画与骨骼挂点降级接入、轻量打击感实现,以及 Low-Poly 渲染与移动端/小游戏包体预算。

## 1. 整数网格模数与导航网格烘焙

### 网格模数约定

- 地形块、高地台阶、城墙段与建筑占地统一采用整数或半整数模数(常见 `2m`、`4m` 或 `5m`,例如地形块 `4m x 4m`,标准哨塔 `2m x 2m`,宽城墙 `4m x 2m`)。
- 拼接面坐标严格对齐模数边界,底座落在 `Y = 0`,避免 `0.01m` 级缝隙导致导航网格出现断裂或孤岛。
- 高低差台阶高度应与寻路代理的 `agent_max_climb` 同步设计:可通行坡道/台阶高度低于 `agent_max_climb`,不可翻越矮墙高于 `agent_max_climb`。

### `NavigationRegion3D` / `NavigationMesh` 参数基线

以标准人形单位(高度 `1.7m`、胶囊半径 `0.35m–0.45m`)为例:

| 参数 | 建议基线 | 设计依据 |
| --- | --- | --- |
| `agent_radius` | `0.45m` | 略大于单位最大碰撞半径,防止贴墙擦挂或卡角 |
| `agent_height` | `1.8m` | 略高于单位身高,确保低矮门洞过滤准确 |
| `agent_max_climb` | `0.4m` | 匹配可上台阶高度,阻挡不可越过的护栏与高台 |
| `agent_max_slope` | `40°–45°` | 陡坡自动裁剪为不可走区 |
| `cell_size` | `0.15m–0.25m` | 约取 `agent_radius` 的 `1/2` 到 `1/3`,兼顾精度与烘焙耗时 |
| `cell_height` | `0.1m–0.2m` | 清晰区分台阶与地面高度 |
| `geometry_parsed_geometry_type` | Static Colliders 或 Mesh Instances(按需统一) | 推荐按专用导航碰撞层或静态地形组筛选,避免把装饰花草烘焙进可行走面 |

动态障碍(如可摧毁建筑或临时路障)使用 `NavigationObstacle3D` 或运行时重烘焙局部区域,不要每帧全图重烘焙。

## 2. 动画、挂点与白盒优雅降级

### 动画命名约定

| 动作类型 | 命名规则 | 示例 |
| --- | --- | --- |
| 循环动作 | 必须带 **`_loop`** 后缀 | `idle_loop`、`walk_loop`、`run_loop` |
| 单次动作 | 不加 `_loop` 后缀 | `attack`、`reload`、`hit`、`die` |

Godot glTF 导入器会自动将 `_loop` 后缀识别为循环播放片段,减少每次重新导入 `.glb` 后手动改循环标志的维护成本。

### 逻辑驱动与优雅降级模板

```gdscript
class_name UnitAnimationDriver
extends Node

@export var visual_root: Node3D
@export var weapon_socket_name: StringName = &"weapon"

var _anim_player: AnimationPlayer
var _skeleton: Skeleton3D
var _weapon_attachment: BoneAttachment3D


func bind_visual_scene() -> void:
	_anim_player = null
	_skeleton = null
	_weapon_attachment = null
	if visual_root == null:
		return
	_anim_player = _find_first_of_type(visual_root, AnimationPlayer) as AnimationPlayer
	_skeleton = _find_first_of_type(visual_root, Skeleton3D) as Skeleton3D
	_ensure_weapon_socket()


func play_state(anim_name: StringName, blend_sec: float = 0.12) -> void:
	# 白盒阶段无 AnimationPlayer 或缺少对应片段时静默降级,不报错崩溃
	if _anim_player == null or not _anim_player.has_animation(anim_name):
		return
	if _anim_player.current_animation == anim_name and _anim_player.is_playing():
		return
	_anim_player.play(anim_name, blend_sec)


func attach_weapon(weapon_scene: PackedScene) -> Node3D:
	if weapon_scene == null or _weapon_attachment == null:
		return null
	for child: Node in _weapon_attachment.get_children():
		child.queue_free()
	var weapon_node := weapon_scene.instantiate() as Node3D
	if weapon_node != null:
		_weapon_attachment.add_child(weapon_node)
	return weapon_node


func _ensure_weapon_socket() -> void:
	if _skeleton == null:
		return
	var bone_idx: int = _skeleton.find_bone(weapon_socket_name)
	if bone_idx == -1:
		return
	_weapon_attachment = BoneAttachment3D.new()
	_weapon_attachment.name = "WeaponSocketAttachment"
	_weapon_attachment.bone_idx = bone_idx
	_skeleton.add_child(_weapon_attachment)


func _find_first_of_type(root: Node, target_type: Variant) -> Node:
	if is_instance_of(root, target_type):
		return root
	for child: Node in root.get_children():
		var found: Node = _find_first_of_type(child, target_type)
		if found != null:
			return found
	return null
```

## 3. 轻量打击感与微反馈

在 Low-Poly 风格中,极低成本即可获得清晰打击感:

1. **受击/攻击挤压拉伸(`Tween`)**:仅作用于 `VisualRoot.scale`(绝不缩放 `CollisionShape3D`!),例如受击瞬间缩放到 `Vector3(1.12, 0.86, 1.12)` 后在 `0.12s` 内 `TRANS_BACK` 回弹至 `Vector3.ONE`。
2. **击退微位移**:通过物理速度冲量或短时间 `VisualRoot` 局部偏移实现;若通过 `Tween` 驱动,新反馈触发前必须先 `kill()` 上一个 `Tween`,节点入池前同样必须 `kill()` 并复位。
3. **短生命周期粒子与音效**:优先使用轻量 `CPUParticles3D`(在 Web / Compatibility / 微信小游戏上兼容性最好)或 `GPUParticles3D`(桌面/原生高端移动),设置 `one_shot = true`,粒子数控制在 `8–24` 个;搭配 `AudioStreamPlayer3D` 随机轻微音高扰动(`pitch_scale` `0.94–1.06`)避免机械重复。

## 4. 性能、渲染兼容与小游戏/移动端包体预算

### 美术与面数基线

- **着色风格**:Low-Poly + Flat Shading 优先采用几何分色 + 纯色 PBR 材质或 `64x64`–`256x256` 极小调色板贴图,避免 2K/4K 漫反射、法线与粗糙度大图。
- **三角面参考预算**:
  - 普通同屏角色/单位:**`500–1,500 tris`**
  - 普通建筑/防御据点:**`300–1,000 tris`**
  - 大型地形/装饰物:按需提供 `LOD0` / `LOD1`,远景裁剪细节
- **Draw Call 控制**:静态同材质部件在导出阶段合批(如配合 `bob-game-assets` 的静态按材质合批工具),大批量重复静态物件(草丛、木桩、石块)优先用 `MultiMeshInstance3D`。

### 渲染器选型与跨端兼容

| 目标平台 | 推荐渲染器 | 需规避特性 |
| --- | --- | --- |
| 桌面端独立发行 | `Forward+` 或 `Mobile` | 按最低显卡目标控阴影级联与后处理 |
| iOS / Android 移动端 | `Mobile` 或 `Compatibility` | 避免昂贵的 Volumetric Fog、SDFGI、全屏 SSR/SSAO |
| Web / 微信小游戏 | **`Compatibility` (OpenGL ES 3 / WebGL 2)** | 禁止依赖 Forward+ 独占特性(SDFGI、VoxelGI、Compute Shader 后处理、复杂 `GPUParticles3D` 碰撞);优先 `CPUParticles3D`、单方向光阴影与烘焙光照 |

### 微信小游戏与移动端首包(4MB)规划

当目标包含微信小游戏(4MB 首包上限)或轻量 Web 加载时:

1. **首包最小化**:首包仅保留启动引导场景、极简加载 UI 与必要核心逻辑,不含重型关卡模型、高清音频与大字库。
2. **字体裁剪**:中文字体采用子集化字体(仅保留 UI 高频字集)或按需加载,避免整包引入 10MB+ 全字库。
3. **音频压缩**:短音效用单声道较低采样率(如 `22.05kHz` / OGG 或 MP3),背景音乐采用流式加载并移入分包/远端资源包。
4. **模型与分包**:纯色 PBR Low-Poly `.glb` 体积通常仅数 KB 到数十 KB,结合 `ResourceLoader.load_threaded_request(...)` 按关卡异步加载非首屏场景与单位包。

## 5. 无头校验命令

提交或导出前执行无头检查,验证所有 GDScript 语法、类型、`.uid` 引用及主场景无启动报错:

```bash
# 确认工程可无头加载并干净退出(关注 stderr 与退出码)
godot --headless --path <project_dir> --quit

# 检查非法文件名(空格、反引号、引号)
find <project_dir> -maxdepth 6 \( -name '*`*' -o -name '* *' -o -name "*'*" -o -name '*"*' \) -not -path '*/.godot/*' -not -path '*/.git/*'
```
