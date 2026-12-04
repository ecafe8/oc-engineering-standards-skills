---
name: help-docs-authoring
description: 端到端编写与维护文档站（MDX 帮助中心）的 skill：按模板写作、基于真实运行应用截图并转 webp、生成符合 house style 的 SVG 流程图并 lint、同步 manifest、校验与 git 提交检查。适用于新增或修改帮助文档、补截图、画流程图、生成 MCP/接口说明文档。项目相关的路径、命令与账号全部来自目标仓库内的 profile。
---

# Help Docs Authoring

通用的文档站编写流程，适用于任何 MDX 文档站项目，不绑定某个具体模板或仓库。项目差异全部放在目标仓库的 `help-docs-profile.yaml` 中。`templates/docs` 只是可参考的骨架示例之一，并非使用本 skill 的前提：只要目标站点满足 profile 描述的目录与命令约定即可。

## 目录结构

skill 目录（可移植，不含项目信息）：

```
help-docs-authoring/
├── SKILL.md                              # 本文件：流程、硬性规则、索引
├── assets/
│   └── help-docs-profile.template.yaml   # 新仓库的 profile 模板
├── tools/
│   └── svg-lint/                         # 流程图 house style 校验器（vendored，零依赖）
└── references/                           # 按需加载，只读当前步骤需要的子目录
    ├── authoring/                        # 模板选择、frontmatter、MDX 组件、写作规范
    ├── screenshots/                      # 截图流程、captures 清单、二进制与 git 规则
    └── diagrams/                         # SVG 流程图 house style 与 lint
```

目标仓库中的 profile（每个仓库一份）：

```
<repo>/.opencode/
├── help-docs-profile.yaml                # 项目配置，非敏感，提交
└── help-docs-profile.secrets.yaml        # 测试账号，由仓库根 .gitignore 忽略
```

## 0. 初始化 profile（每个仓库一次）

1. 定位仓库根目录（`git rev-parse --show-toplevel`），读取 `<repo>/help-docs-profile.yaml`。存在则直接进入第 1 步。
2. 不存在则：
   - 复制 `assets/help-docs-profile.template.yaml` 为 `<repo>/help-docs-profile.yaml`。
   - 自动探测：查找 `manifest.ts`、读目标 `package.json` 的 scripts、读 `.gitattributes`。
   - 把探测结果列给用户确认，确认后写入。
3. 询问测试账号（用户名、密码、登录地址），写入 `<repo>/help-docs-profile.secrets.yaml`。若仓库根 `.gitignore` 未忽略该文件，先补上并告知用户。
   - 账号只用于截图：不回显、不写入其他文件、不出现在交付报告里。
   - 用户暂不提供时，需要截图的条目标记为"待补"，其余步骤照常进行。
4. profile 中所有路径都相对仓库根目录。

## 1. 工作流

| 步骤 | 做什么 | 按需加载 |
| --- | --- | --- |
| 1. 需求与归属 | 确定 slug、所属分组、适用角色、是否正式页面、文档类型（模板 kind） | `references/authoring/templates.md`、`frontmatter.md` |
| 2. 核对事实 | 从 `app.productRepo` 的页面源码核对菜单名、按钮文案、字段；或使用用户提供的截图 | — |
| 3. 截图（如需要） | 写 captures 清单 → chrome-devtools 采集 → 脱敏 → 转 webp | `references/screenshots/` 全部 |
| 4. 流程图（如需要） | 先列节点与连线，再生成 SVG，运行 lint | `references/diagrams/svg-house-style.md` |
| 5. 写作 | 按模板写 MDX，引用图片与流程图 | `references/authoring/mdx-components.md`、`writing-style.md` |
| 6. 同步 manifest | 新 slug 加入 profile 指定的 manifest 分组；改名或删除时同步修改内部链接 | — |
| 7. 校验 | 运行 `commands.test`、`commands.check`；涉及渲染时运行 `commands.build` | — |
| 8. 提交前检查 | 存在二进制文件时，检查 `.gitattributes` 与文件格式 | `references/screenshots/binary-git.md` |
| 9. 交付报告 | 列出新增/修改文件、待补项（缺截图、缺账号）、校验结果 | — |

第 1–4 步的产出应先整理成清单交用户确认，再进入写作。

## 2. 硬性规则

- 新文档以 `draft: true` 起步，经人工确认后再去掉。
- 产品界面截图只能来自真实运行的应用（chrome-devtools 采集）。`generate_image` 只用于示意插图，并在图注中标注"示意"。
- 截图前必须脱敏：达人邮箱、手机号、真实昵称、金额等。脱敏后人工查看一遍。
- 图片文件（`.webp`、`.png`、`.jpg`）只能通过 shell 命令生成或复制，**禁止用 write/edit 工具写入**，否则文件损坏。
- 不编造按钮文案或菜单名。无法核对时在草稿中标注"（待核对）"，并告知用户。
- frontmatter 只使用 profile 声明的字段，值不加引号（校验器按原样读取）。
- 新文档必须进入 manifest，否则测试失败。
- 不删除已有文件。覆盖已有文档前先读取并让用户确认。

## 3. 完成标准

- `commands.test` 通过（内容一致性、frontmatter）。
- `commands.check` 通过（lint + 类型检查）。
- 所有流程图通过 `node <skill-dir>/tools/svg-lint/bin/svg-lint.mjs <文件>`，0 errors、0 warnings。
- 所有图片 `file` 显示为真实图片格式。
- 在 `commands.dev` 下可以访问新页面（环境允许时）。
