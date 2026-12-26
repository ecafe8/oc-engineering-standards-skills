# Bob-Pipe 目录结构、建模模式与人形骨架动画

本参考文档基于 Bob 1.3+(`bob spec`)编写,文中所有 `.pipe` 代码均已通过 `bob eval --json --full` 实测(0 错误、0 警告、全闭合)。示例全部使用通用游戏资产名(`watchtower`、`terrain_tile`、`musketeer`)。

## 1. 资产源码与引擎产物分离

推荐仓库目录布局:

```text
project/
├── assets_src/
│   ├── .gdignore                    # Godot 项目必放空文件,避免编辑器扫描源码目录
│   └── bob/
│       ├── common/
│       │   ├── icon_rig_building.pipe   # 建筑统一俯视/等轴测图标相机与灯光
│       │   └── icon_rig_unit.pipe       # 角色统一图标相机与灯光
│       ├── units/
│       │   └── musketeer.pipe
│       ├── buildings/
│       │   └── watchtower.pipe
│       ├── terrain/
│       │   └── terrain_tile.pipe
│       └── build_assets.sh          # 一键门禁、导出 GLB、可选合批、渲染图标
└── assets/
    ├── models/                      # 引擎加载的最终 .glb 产物
    └── ui/
        └── icons/                   # 同源渲染的 256x256 透明底 RGBA PNG 图标
```

> 共用色板与参数:Bob 单脚本可通过 CLI `--set name=value` 或 `--variant "a=1;b=2"` 注入顶层变量覆盖,或在批产脚本中把公用参数头部与目标 `.pipe` 拼接后通过标准输入 `-` 送给 `bob eval`(注意若脚本使用 `clips(...)`,它必须仍位于合并后的第一行)。

## 2. 坐标系、Low-Poly 与静态多部件规范

- **坐标系与尺度**:Z-up、米制(`1.0 = 1m`)、角度制(`degrees`)。所有资产底座或双脚严格落在 `z = 0`,优先使用 `z0=0`、`align_z0(0)` 与 `assert grounded(part, z=0)` 固化接地约束。
- **低模与切面**:圆弧类几何控制 `segs=6..12`、球体用 `icosphere(r, 1)` 或 `icosphere(r, 2)`,最后调用 `flat()` 保证 Low-Poly 平直着色切面。
- **每 part 单材质与私有变量**:Bob 中每个顶层导出 part 只保留一种材质。不同色块必须拆成独立命名的顶层 part(`base`、`timber`、`roof`);仅参与布尔切割或拼接的中间体一律用 `_` 前缀(`_door_cutter`、`_posts`)隐藏不导出。
- **`--scene` 导出与灯光隔离**:`bob eval --out f.glb` 默认只导出**最后一个顶层 part**(或所有 `bind()` 到骨架的 part)。导出多材质静态建筑/地形必须加 `--scene --out f.glb`,且静态资产 `.pipe` 中**严禁**写 `light(...)` 或 `camera(...)`,否则 `--scene` 会把灯光与相机节点一并写入 `.glb` 污染引擎场景。

### 示例 A:静态多材质哨塔(`watchtower.pipe`)

```python
footprint = 2.0
base_h = 1.6
deck_h = 1.6

_door_cutter = box(0.65, 0.5, 1.2, at=(0, -footprint / 2, 0.55))
base = box(footprint, footprint, base_h, z0=0)
  | cut(_door_cutter)
  | flat()
  | mat("stone_wall", color="#7d7c78", roughness=0.9, metallic=0.0)

_post = box(0.18, 0.18, deck_h, z0=base_h)
_post_xy = footprint / 2 - 0.14
_posts = join([_post | move(x, y, 0) for x in (-_post_xy, _post_xy) for y in (-_post_xy, _post_xy)])
_deck = box(footprint + 0.25, footprint + 0.25, 0.16, z0=base_h)
_rail = box(footprint + 0.25, footprint + 0.25, 0.5, z0=base_h + 0.16)
  | cut(box(footprint - 0.05, footprint - 0.05, 0.6, z0=base_h + 0.12))
timber = join(_deck, _posts, _rail)
  | flat()
  | mat("timber", color="#7a5435", roughness=0.85, metallic=0.0)

roof = cone(footprint * 0.85, 0.08, 1.1, segs=4, z0=base_h + deck_h)
  | rot(0, 0, 45)
  | flat()
  | mat("roof_tile", color="#5d3f37", roughness=0.8, metallic=0.0)

assert grounded(base, z=0), "watchtower base must sit on z=0"
assert size_z(roof) <= 1.2, "roof height exceeds budget"
assert clearance(base, roof) > 1.0, "roof must stay clear of base"
```

导出命令:

```bash
bob eval --json --full --scene --out assets/models/watchtower.glb assets_src/bob/buildings/watchtower.pipe
```

### 示例 B:整数网格模块化地形块(`terrain_tile.pipe`)

```python
tile = 4.0
base_h = 0.5
curb_h = 0.15

earth = box(tile, tile, base_h, z0=0)
  | align_z0(0)
  | flat()
  | mat("soil", color="#6e5a44", roughness=0.95, metallic=0.0)

grass = box(tile, tile, curb_h, z0=base_h)
  | flat()
  | mat("turf", color="#567d46", roughness=0.9, metallic=0.0)

assert grounded(earth, z=0), "terrain tile must sit on z=0"
assert size_x(earth) == tile and size_y(earth) == tile, "tile must match grid module"
```

配合 `--variant` 一次批量导出平地与高台变体:

```bash
bob eval --json --full --scene --out-dir assets/models --ext glb \
  --variant "curb_h=0.15" --variant "curb_h=0.4" \
  assets_src/bob/terrain/terrain_tile.pipe
```

## 3. 人形骨架、挂点、多段动画与 LOD

### 关键规则

1. **首行 `clips(...)`**:必须放在脚本第一行。循环动画统一用 `_loop` 后缀(`idle_loop`、`walk_loop`),自定义片段指定秒数(`reload=1.4`),不循环的自定义片段列入 `once=["reload"]`。
2. **标准人形骨架与 `socket` 挂点**:`skeleton("biped", size=1.7, names="humanoid", root=true, add=[("weapon", head, tail, "hand_r", "socket")])` 会生成 Godot / Unity / VRM 通用骨骼名、位于地面的 `root` 根骨骼,以及绑定在右手 `hand_r` 的 `weapon` 挂点。不确定关节坐标时,可先用 `print(rig)` 在 `bob eval --json` 的 `log` 中查看精确坐标。
3. **内置步态与自定义动作防滑步**:内置 `cycle(rig, "idle"|"walk"|"attack")` 对应基础循环与攻击;在条件分支中将 `clip == "walk_loop"` 映射到 `cycle(rig, "walk")`。定制战术动作(装填、举盾、架枪)用 `pose(rig, ...)` + `keys(t, [...])`,同时微微下压重心(`move=(0, 0, -0.02)`)并用 `reach(..., "foot_l", ...)` / `reach(..., "foot_r", ...)` 将双脚锁定在地面坐标防滑步。
4. **绑定顺序与刚性配饰**:几何体完成全部建模、布尔和 `align_z0(0)` 并通过 `assert grounded(...)` 后再执行 `bind(p)`(蒙皮后因初始帧姿态微动,接地检查应在静止态 `_body_raw` 上完成)。头盔、眼镜、帽子等刚性头饰用 `bind(p, "head")` 避免被颈部/肩部权重拉变形。
5. **多级 LOD**:在 `bind(p)` 前插入 `decimate(ratio)` 或 `decimate(faces=N)` 生成低模 LOD,如 `head_LOD0 = _head_raw | bind(p, "head") ...` 与 `head_LOD1 = _head_raw | decimate(0.35) | bind(p, "head") ...`;注意若源网格面数本身极低,过低的 `decimate` 比例会触发 `"decimate changed the shape"` 警告,应调整比例或仅对高面数部件做简化。

### 示例 C:带骨架、武器挂点、多段动画与 LOD 的人形单位(`musketeer.pipe`)

```python
clips("idle_loop", "walk_loop", "attack", reload=1.4, once=["reload"])

rig = skeleton("biped", size=1.7, names="humanoid", root=true,
  add=[("weapon", (-0.532, -0.017, 0.950), (-0.532, -0.350, 0.950), "hand_r", "socket")])

_leg_l = cyl(0.075, 0.88, segs=10, at=(0.09, 0, 0), z0=0)
_leg_r = cyl(0.075, 0.88, segs=10, at=(-0.09, 0, 0), z0=0)
_torso = box(0.32, 0.20, 0.56, z0=0.84) | bevel(vertical, 0.04, segs=2)
_arm_l = tube([(0.178, 0, 1.38), (0.383, 0.007, 1.149), (0.532, -0.017, 0.950)], [0.055, 0.048, 0.04])
_arm_r = tube([(-0.178, 0, 1.38), (-0.383, 0.007, 1.149), (-0.532, -0.017, 0.950)], [0.055, 0.048, 0.04])
_body_raw = join(_leg_l, _leg_r, _torso, _arm_l, _arm_r) | align_z0(0)
_head_raw = icosphere(0.11, 2, at=(0, 0, 1.56))
_helmet_raw = cone(0.16, 0.07, 0.11, segs=10, z0=1.60)

assert grounded(_body_raw, z=0), "unit rest mesh must touch z=0"
assert size_z(_body_raw) <= 1.55, "torso and limbs height out of range"

_reload_arm_r = keys(t, [(0.0, (0, -25, 0)), (0.5, (-55, -20, 15)), (1.0, (-35, -15, 10)), (1.4, (0, -25, 0))])
_reload_arm_l = keys(t, [(0.0, (0, 25, 0)), (0.5, (-50, 20, -15)), (1.0, (-30, 15, -10)), (1.4, (0, 25, 0))])
_reload_base = pose(rig, arm_r=_reload_arm_r, arm_l=_reload_arm_l, spine=(6, 0, 0), move=(0, 0, -0.02))
_reload_pose = reach(
  reach(_reload_base, "foot_l", (0.092, 0.010, 0.08), bend=(0, -1, 0), turn=(0, 0, 0)),
  "foot_r", (-0.092, 0.010, 0.08), bend=(0, -1, 0), turn=(0, 0, 0)
)

p = cycle(rig, "idle") if clip == "idle_loop" else (
    cycle(rig, "walk") if clip == "walk_loop" else (
    cycle(rig, "attack") if clip == "attack" else _reload_pose))

body_LOD0 = _body_raw | bind(p) | flat() | mat("tunic", color="#3a5a8c", roughness=0.85, metallic=0.0)
head_LOD0 = _head_raw | bind(p, "head") | flat() | mat("skin", color="#d8ab88", roughness=0.8, metallic=0.0)
head_LOD1 = _head_raw | decimate(0.35) | bind(p, "head") | flat() | mat("skin", color="#d8ab88", roughness=0.8, metallic=0.0)
helmet = _helmet_raw | bind(p, "head") | flat() | mat("helm_steel", color="#7a828c", roughness=0.4, metallic=0.65)
```

导出命令(骨骼绑定部件默认随 `--out` 全部导出,无需 `--scene`):

```bash
bob eval --json --full --out assets/models/musketeer.glb assets_src/bob/units/musketeer.pipe
```

## 4. Bob → Godot 4 朝向衔接

| 阶段 | 坐标系 | 人形正面朝向 | 左侧方向 | 上方向 |
| --- | --- | --- | --- | --- |
| Bob `.pipe` 源码 | Z-up | `-Y` | `+X` | `+Z` |
| 导出 `.glb`(glTF 2.0) | Y-up | **`+Z`** | `-X` | `+Y` |
| Godot 4 逻辑节点(`look_at`) | Y-up | **`-Z`** | `-X` | `+Y` |

因此,Bob 导出的绑定角色 `.glb` 挂入 Godot 4 场景时,应按 `godot-3d-standards` 约定在 `VisualRoot` 节点统一设置 `rotation_degrees.y = 180.0`,逻辑移动与索敌代码始终保持标准 `-Z` 前向。
