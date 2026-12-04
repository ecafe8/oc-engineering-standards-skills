# captures 清单格式

每篇需要截图的文档对应一份清单，记录每张图的采集方式。清单可以重放：界面改版后，只需重拍 `status` 为 `changed` 的条目。

## 位置

profile `assets.captures` 下的 `<slug>.yaml`。清单属于文档源码，应提交到仓库。

## 格式

```yaml
slug: quick-start
viewport: { width: 1440, height: 900 }
shots:
  - id: user-menu
    output: quick-start/user-menu.webp   # 相对 assets.images
    route: /                             # 相对 app.devUrl
    steps:
      - click: 头像菜单                  # 描述性文本，执行时用 take_snapshot 找 uid
    capture: element                     # element | page
    target: 用户菜单                     # capture 为 element 时描述目标区域
    mask: [邮箱, 手机号]                 # 需要脱敏的区域描述，无则省略
    caption: 用户菜单——切换职能角色、IM 系统设置、帐号设置、登出。
    status: pending                      # pending | done | changed | needs-review
```

## 字段说明

| 字段 | 说明 |
| --- | --- |
| `id` | 清单内唯一，用于在文档与清单之间对应 |
| `output` | 输出路径，相对 profile `assets.images`，必须以 `.webp` 结尾 |
| `route` | 页面路由，相对 `app.devUrl` |
| `steps` | 到达截图状态前需要执行的操作，按顺序 |
| `capture` | `element` 截取指定元素，`page` 截取整页 |
| `mask` | 脱敏区域的描述，用于脱敏步骤与人工核对 |
| `caption` | 与文档中的图注保持一致 |
| `status` | `pending` 待采集，`done` 已完成，`changed` 界面变化需重拍，`needs-review` 需人工判断 |

## 维护规则

- 清单与文档同时更新：文档中新增图片就新增条目，删除图片就删除条目。
- `caption` 与文档中的图注同步修改。
- 同一张图被多篇文档引用时，只保留一份图片，并在清单中注明。
