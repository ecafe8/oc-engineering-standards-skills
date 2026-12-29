# 场景与视觉解耦、状态反馈、坐标系与工程命名

本参考文档提供 `VisualRoot` 架构模板、状态反馈实现、对象池清理清单、坐标系桥接规则与 Git/命名规范。示例代码均使用通用标识符(`UnitBase`、`VisualFeedbackHelper`、`swordsman`、`watchtower`),不绑定特定项目。

## 1. `VisualRoot` 场景树契约

逻辑根节点与外部美术资产彻底解耦:业务逻辑只访问逻辑层节点和通用视觉辅助方法,不直接依赖 `.glb` 内部的节点层级或单个网格名。

```text
UnitBase (CharacterBody3D)          # 逻辑脚本 unit_base.gd
├── CollisionShape3D                # 胶囊/盒体碰撞,底面贴齐 Y = 0
├── NavigationAgent3D               # 寻路代理
├── Hurtbox (Area3D)                # 受击/交互检测
└── VisualRoot (Node3D)             # 美术容器;外部 +Z 资产在此设 rotation_degrees.y = 180.0
    └── ModelScene (实例化 .glb)     # 含 Skeleton3D / 多个 MeshInstance3D / AnimationPlayer
```

### 严禁的反模式

```gdscript
# 错误示范: 严禁这样写
@onready var mesh: MeshInstance3D = $MeshInstance3D

func flash_hit() -> void:
	# 1. 多部件 .glb 中根本不止一个 MeshInstance3D
	# 2. 会覆盖原有 PBR 材质(金属度/粗糙度/原色丢失)
	# 3. 若 material_override 是共享资源,会污染场上所有同类单位
	mesh.material_override.albedo_color = Color.WHITE
```

## 2. 状态反馈与视觉辅助方法

递归收集 `VisualRoot` 下所有 `MeshInstance3D`,通过共享的半透明 `material_overlay` 叠加层(或 Godot 4 `set_instance_shader_parameter`)表达受击闪白、选中高亮、灼烧变暗等状态,绝不破坏原 `surface_override_material` 或模型内嵌材质。

```gdscript
class_name VisualFeedbackHelper
extends Node

@export var visual_root: Node3D
@export var hit_flash_overlay: Material
@export var selected_overlay: Material
@export var scorched_overlay: Material

var _meshes: Array[MeshInstance3D] = []
var _flash_tween: Tween
var _active_state_overlay: Material


func refresh_mesh_cache() -> void:
	_meshes.clear()
	if visual_root == null:
		return
	_collect_meshes(visual_root)


func _collect_meshes(node: Node) -> void:
	if node is MeshInstance3D:
		_meshes.append(node)
	for child: Node in node.get_children():
		_collect_meshes(child)


func play_hit_flash(duration: float = 0.12) -> void:
	if hit_flash_overlay == null:
		return
	_kill_flash_tween()
	_apply_overlay(hit_flash_overlay)
	_flash_tween = create_tween()
	_flash_tween.tween_interval(duration)
	_flash_tween.tween_callback(func() -> void: _apply_overlay(_active_state_overlay))


func set_persistent_overlay(overlay: Material) -> void:
	_active_state_overlay = overlay
	if _flash_tween == null or not _flash_tween.is_running():
		_apply_overlay(_active_state_overlay)


func set_instance_param(param_name: StringName, value: Variant) -> void:
	# 适用于统一自定义 Shader 的逐实例参数(不复制材质资源,零材质实例膨胀)
	for mesh: MeshInstance3D in _meshes:
		mesh.set_instance_shader_parameter(param_name, value)


func reset_for_pool() -> void:
	_kill_flash_tween()
	_active_state_overlay = null
	_apply_overlay(null)
	if visual_root != null:
		visual_root.position = Vector3.ZERO
		visual_root.scale = Vector3.ONE


func _apply_overlay(overlay: Material) -> void:
	for mesh: MeshInstance3D in _meshes:
		mesh.material_overlay = overlay


func _kill_flash_tween() -> void:
	if _flash_tween != null and _flash_tween.is_valid():
		_flash_tween.kill()
	_flash_tween = null
```

> 关键点:
> - `hit_flash_overlay`、`selected_overlay` 可做成共享 `.tres` 材质资源(如 `StandardMaterial3D` 设 `shading_mode = SHADING_MODE_UNSHADED`、`transparency = TRANSPARENCY_ALPHA`、轻量 alpha 叠加色,或 `ShaderMaterial`),多个单位共享同一份 `Material` 引用而不改其属性,避免材质污染与着色器重编译。
> - 动态替换 `VisualRoot` 下模型(例如白盒替换为正式 `.glb`,或建筑升级换模型)后,必须重新调用 `refresh_mesh_cache()`。

## 3. 对象池(`ObjectPool`)回收与复用清单

对象池复用单位、投射物或特效节点时,最常见的幽灵 Bug 来自上一次生命周期残留的视觉与异步状态。`on_release()` 与 `on_acquire()` 必须覆盖以下项:

1. **视觉叠加清零**:遍历 `VisualRoot` 下所有 `MeshInstance3D`,设置 `mesh.material_overlay = null`,并重置自定义 `instance_shader_parameter`(如 `flash_amount = 0.0`)。
2. **异步句柄清理**:`kill()` 所有活跃 `Tween`;停止并断开/复位业务 `Timer`。
3. **变换复位**:将 `VisualRoot.position` 复位为 `Vector3.ZERO`、`VisualRoot.scale` 复位为 `Vector3.ONE`,保留预设的朝向桥接旋转(例如 `visual_root.rotation_degrees = Vector3(0.0, visual_yaw_offset_deg, 0.0)`),避免挤压拉伸或击退动画残留。
4. **动画复位**:若存在 `AnimationPlayer`,调用 `stop(true)` 回到初始态并播放默认待机(如 `idle_loop`)。
5. **物理与导航状态**:回收时禁用碰撞监测与 `set_physics_process(false)`,隐藏节点;复用时先设新 `global_position` 再启用物理与导航目标,避免旧位置触发误碰撞。

## 4. 3D 空间、比例与朝向桥接

| 约定项 | 标准规则 | 说明 |
| --- | --- | --- |
| 单位尺度 | `1 unit = 1m` | 人形单位约 `1.6m–1.8m`,门洞/通道与角色胶囊匹配 |
| 垂直锚点 | 脚底/底座落在 `Y = 0` | 场景摆放、地面贴合与阴影偏移无需硬编码高度补偿 |
| 逻辑正前方 | 局部 **`-Z`** | 与 Godot `Node3D.look_at(target, Vector3.UP)` 语义一致 |
| `+Z` 外部资产桥接 | 在 `VisualRoot` 一次性设 `rotation_degrees.y = 180.0` | 如 Bob 导出的绑定角色 `.glb` 静止态面朝 `+Z`,仅在容器层旋转一次 |

```gdscript
# 逻辑层始终按 Godot 标准 -Z 朝向目标,不关心底层模型原始朝向
func face_target(world_target: Vector3) -> void:
	var flat_target := Vector3(world_target.x, global_position.y, world_target.z)
	if global_position.distance_squared_to(flat_target) < 0.0001:
		return
	look_at(flat_target, Vector3.UP)
```

严禁在移动、索敌或技能脚本里到处写 `look_at(...)` 后再手动 `rotate_y(PI)` 弥补资产朝向差异;所有朝向修正必须收敛在 `VisualRoot`。

## 5. 工程、Git 与文件命名规范

### `.gitignore` 最小基线

Godot 4 依赖 `.import` 记录导入参数与压缩格式,依赖 `.uid` 维持稳定资源 ID。丢失这两类文件会导致重命名断链和无头构建异常。

```gitignore
# Godot 4 本地缓存与导出产物
.godot/
export/
builds/

# 编辑器与系统临时文件
*.tmp
.DS_Store
Thumbs.db
```

**明确保留入库**:`*.import`、`*.uid`、`project.godot`、`export_presets.cfg`(不含密钥/签名凭据;凭据通过环境变量或本地未跟踪文件注入)。

### 文件、目录与脚本命名

- **目录与资源文件**:纯 ASCII `snake_case`,如 `scenes/units/swordsman.tscn`、`scripts/units/unit_base.gd`、`assets/models/watchtower.glb`、`assets/materials/hit_flash_overlay.tres`。
- **GDScript 类型名**:`class_name` 与内部类用 `PascalCase`(如 `UnitBase`、`VisualFeedbackHelper`),方法与变量用 `snake_case`,常量用 `UPPER_SNAKE_CASE`。
- **严禁非法字符**:路径和文件名中绝对不能包含反引号(`` ` ``)、空格、单双引号、中文标点或 Shell 特殊字符(`$`、`*`、`?`、`;`),防止 `res://` 引用解析失败、导出清单损坏或 CLI 脚本中断。
