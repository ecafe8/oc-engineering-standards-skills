# 自动化质量门禁、批产与合批、GLB 边界及同源 2D 图标

本参考文档提供 Bob 资产质量门禁脚本、按材质静态合批策略、Bob 光追与实时 GLB 特性边界对照表、同源 2D 透明底 UI 图标管线,以及本机预览、MCP 与 FBX 回退工作流。

## 1. 自动化质量门禁(`bob eval --json --full`)

`bob eval --json --full` 通常在毫秒级完成几何求值,返回完整指标:

- `ok == true`:无语法、求值或 `assert` 失败。
- `warnings == []`:无非流形、自交、`reach` 拉伸不足或 `decimate` 形状失真警告。
- `parts.<name>.watertight == true` 且 `boundary_edges == 0`、`non_manifold_edges == 0`:关键实体完全闭合无破洞。
- `sum(parts[*].tris)`:总三角面数落在目标预算内(如角色 `500–1,500 tris`,建筑 `300–1,000 tris`;若脚本含多级 LOD,按 `LOD0` 部件单独求和)。
- `min(parts[*].bbox_min[2])`:静态资产严格贴近 `0.0`(建议允许误差 `±0.002m` 以容纳浮点/初始帧姿态偏移)。
- `lights == 0`:供 `--scene` 导出的静态游戏资产脚本内不得残留预览灯光。

### 门禁校验 + 批产脚本模板(`assets_src/bob/build_assets.sh`)

```bash
#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/../.." && pwd)"
BOB_BIN="${BOB_BIN:-bob}"
GLB_MERGE="${GLB_MERGE:-}" # 可选: 指向 Bob 上游仓库的 tools/glb_merge.py

mkdir -p "$ROOT_DIR/assets/models" "$ROOT_DIR/assets/ui/icons"

check_json_gate() {
  local json="$1"
  local max_tris="$2"
  local require_zero_lights="$3"
  python3 - "$json" "$max_tris" "$require_zero_lights" <<'PY'
import json, sys
data = json.loads(sys.argv[1])
max_tris = int(sys.argv[2])
zero_lights = sys.argv[3] == "1"

assert data.get("ok") is True, f"bob eval failed: {data.get('error')}"
assert not data.get("warnings"), f"bob warnings: {data.get('warnings')}"
if zero_lights:
    assert data.get("lights", 0) == 0, f"game GLB script must not define lights: {data.get('lights')}"

parts = data.get("parts", {})
assert parts, "no exported parts"
lod0_tris = 0
min_z = min(p["bbox_min"][2] for p in parts.values())
for name, info in parts.items():
    assert info.get("watertight") is True, f"part {name} is not watertight"
    if not name.endswith("_LOD1") and not name.endswith("_LOD2"):
        lod0_tris += int(info.get("tris", 0))

assert lod0_tris <= max_tris, f"LOD0 tris {lod0_tris} exceeds budget {max_tris}"
assert abs(min_z) <= 0.01, f"asset not grounded at z=0 (min_z={min_z})"
print(f"PASS: parts={len(parts)} lod0_tris={lod0_tris} min_z={min_z:.4f}")
PY
}

# 1. 静态建筑与地形(--scene 导出 + 可选按材质合批)
for src in "$ROOT_DIR"/assets_src/bob/buildings/*.pipe "$ROOT_DIR"/assets_src/bob/terrain/*.pipe; do
  [ -e "$src" ] || continue
  stem="$(basename "$src" .pipe)"
  out_glb="$ROOT_DIR/assets/models/${stem}.glb"
  json="$("$BOB_BIN" eval --json --full --scene --out "$out_glb" "$src")"
  check_json_gate "$json" 1000 1
  if [ -n "$GLB_MERGE" ] && [ -f "$GLB_MERGE" ]; then
    python3 "$GLB_MERGE" "$out_glb" "$out_glb"
  fi
done

# 2. 骨骼动画角色(默认导出全部 bind 部件,不走静态合批)
for src in "$ROOT_DIR"/assets_src/bob/units/*.pipe; do
  [ -e "$src" ] || continue
  stem="$(basename "$src" .pipe)"
  out_glb="$ROOT_DIR/assets/models/${stem}.glb"
  json="$("$BOB_BIN" eval --json --full --out "$out_glb" "$src")"
  check_json_gate "$json" 1500 1
done
```

## 2. 按材质合批降 Draw Call(`glb_merge.py`)

因为 Bob 每种材质需要独立的顶层 part,复杂建筑可能导出多个 Mesh 节点。可在批产步骤中调用 Bob 上游仓库自带的 `python3 tools/glb_merge.py in.glb out.glb` 按相同材质自动合并静态网格以降低 Draw Call。

**合批边界**:
- 适用于静态建筑、城墙、地形块、静态道具。
- **不要**对带骨骼蒙皮的角色或需要在引擎中单独旋转/隐藏的子节点(如炮塔旋转炮管、可开门扇、独立挂点占位节点)盲目整包合批;必要时将可动件与静态底座拆成独立 `.pipe`。

## 3. Bob 光追 vs 游戏 GLB 特性边界

以下特性在 Bob 离线光线追踪中效果出众,但**不会随 `.glb` 导出到实时游戏引擎**:

| Bob 特性 | Bob 渲染器 | `.glb` 导出 | 游戏资产正确替代做法 |
| --- | --- | --- | --- |
| 程序化材质 `shader="brick"\|"wood"\|"marble"\|"windows"\|"alpine"\|"ripple"` 等 | 支持 | **不支持** | 用几何分色(砖块/窗框/瓦檐建模) + 纯色 PBR `mat(...)`,或带 UV 的贴图 |
| `clearcoat_tex`、`wear`、`dirt`、`grime`、`plank` 等程序化微表面参数 | 支持 | **不支持** | 用纯色 PBR `color` / `roughness` / `metallic` 区分材质反光层次 |
| `fur()` 毛发/草丝/地毯丝 | 支持(CPU) | **不支持** | 用低模几何叶片/体块表达草丛与毛发轮廓 |
| `snow()`、`rain()`、`fog()`、`world(physical=...)` 大气特效 | 支持 | **不支持** | 在游戏引擎中用粒子系统与环境雾实现 |
| 纯色 PBR `mat("name", color="#rrggbb", roughness=..., metallic=...)` | 支持 | **完整支持** | Low-Poly 游戏资产默认首选 |
| 带 UV 的 `texture` / `normal_tex` / `rough_tex`(如 OBJ 导入带 UV) | 支持 | **支持** | 需要贴图细节时使用极小调色板或压缩贴图 |

## 4. 一源两用:同源直出 2D 透明底 UI 图标

通过将纯几何资产 `.pipe` 与统一的图标灯光/相机片段拼接,即可从同一份 3D 源码渲染出与战场模型 100% 同画风、同色板的 2D 透明底 RGBA PNG 图标,避免维护两套美术资源。

### 统一图标渲染片段示例(`common/icon_rig_building.pipe`)

```python
light("sun", dir=(-0.6, 0.5, -1.0), power=3.0)
light("area", at=(3.0, -3.5, 4.0), look=(0, 0, 1.8), power=260, size=2.0)
camera((5.2, -5.2, 4.4), (0, 0, 1.8), fov=28, ortho=false)
render(size=(256, 256), spp=32, transparent=true, ground=false)
```

> 说明:需要严格等轴测构图时将 `camera(..., ortho=true)` 打开;角色类小尺寸目标可调整相机至 `camera((2.2, -2.2, 1.8), (0, 0, 0.85), fov=28)`。`transparent=true, ground=false` 会输出无天空无地面、带 Alpha 通道的 RGBA PNG。

### 渲染命令与防踩坑要点

```bash
# 1. 静态建筑正式图标(Apple Silicon 默认走 Metal GPU 光追)
cat assets_src/bob/buildings/watchtower.pipe assets_src/bob/common/icon_rig_building.pipe \
  | bob eval --json --full --render assets/ui/icons/watchtower.png -

# 2. 快速草稿迭代(--fast 走光栅化极速预览,或 --preview 400px 8spp)
cat assets_src/bob/buildings/watchtower.pipe assets_src/bob/common/icon_rig_building.pipe \
  | bob eval --json --full --fast --render assets/ui/icons/watchtower_draft.png -

# 3. 含 clips(...) 的角色脚本必须加 --frames 1,否则会输出整套动画序列帧!
cat assets_src/bob/units/musketeer.pipe assets_src/bob/common/icon_rig_unit.pipe \
  | bob eval --json --full --frames 1 --render assets/ui/icons/musketeer.png -

# 4. 独立含相机与灯光脚本的批量图标导出
bob eval --out-dir assets/ui/icons --ext png assets_src/bob/icons/*.pipe
```

> 若角色 `.pipe` 同时声明了 `head_LOD0` 与 `head_LOD1` 等重叠 LOD 部件,可在 `icon_rig_unit.pipe` 中追加 `del("head_LOD1")` 避免渲染图标时高低模重叠。

## 5. 本机预览、MCP 与 FBX 回退工作流

- **GPU 加速**:Apple Silicon(M 系列)默认启用 Metal GPU 光线追踪(`--gpu` 默认开启,调试对比时可用 `--cpu`),执行 `bob devices` 查看可用后端与设备名。
- **交互式实时预览**:本地调参使用 `bob view file.pipe` 或 `bob-live file.pipe`,保存 `.pipe` 即时刷新 3D 视口。
- **AI Agent 交互式建模(MCP)**:可接入 Bob 生态的 `bob-mcp.py` MCP 服务,为 Agent 提供 `spec`、`eval`、`render`、`inspect` 工具,实现"改代码 → 秒级评估指标 → 视觉自查"闭环。
- **FBX 格式回退**:若外部工具链、旧版引擎插件或特定小游戏导出链路需要 `.fbx` 格式,先按上述规范导出干净的 `.glb`,再使用 Bob 生态的 `bob-fbx` 转换工具将 `.glb` 转为 `.fbx`,不破坏 `.pipe` 源码单一事实来源。
