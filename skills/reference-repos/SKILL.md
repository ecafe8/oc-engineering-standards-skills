---
name: reference-repos
description: 把其他 git 仓库克隆到项目的 references 目录作为只读代码参考,并保持同步。提供 add/sync/list/remove/verify 脚本、清单登记(.references.conf)、只读保护(文件去写权限 + 禁用 push),以及把旧的 submodule 方案迁移为清单的 migrate 命令。适用于需要对照、借鉴其他仓库实现,添加/更新/删除参考仓库,检查参考代码是否只读,或把已有的 references submodule 迁移过来;只要用户提到参考仓库、reference、references 目录、克隆别人的代码来看、submodule 迁移,即使没有明确提到 skill 也应使用。
---

# 只读参考仓库

把外部 git 仓库克隆到项目内的 `references/` 目录,只用于阅读和借鉴。本 skill 与具体项目无关,所有路径都相对项目根目录。

脚本:`<skill-dir>/scripts/sync-reference.sh`(仅依赖 bash 与 git;例如安装在项目 `.agents/skills/reference-repos/` 时为该路径,安装在全局或 Bot `skills/` 目录时按实际安装路径调用)。下文简写为 `sync-reference.sh`,实际调用时按本 Skill 所在目录调用。

## 命令

| 命令 | 作用 |
| ---- | ---- |
| `add <url> [--name 名称] [--branch 分支] [--ref tag\|sha]` | 浅克隆并登记到清单,首次使用时更新 `.gitignore` |
| `sync [名称]` | 同步全部或指定仓库(fetch 后切到远端最新,要求无本地改动) |
| `list` | 列出已登记仓库与当前提交 |
| `remove <名称>` | 解锁、删除检出并移除登记 |
| `verify [名称]` | 检查无可写文件、无本地改动、已禁用 push、origin 与清单一致 |
| `migrate [--dry-run]` | 把 `.gitmodules` 中 `references/` 下的 submodule 迁移为清单登记 |

全局选项 `--dir <目录>`(或环境变量 `REFERENCES_DIR`)可改目录,默认 `references`,必须是项目内相对路径。

## 清单

`references/.references.conf` 入库,检出内容被 `.gitignore` 忽略。每行 `名称 URL [分支|-] [ref|-]`,示例见 `templates/references.conf`。名称可用 `/` 分层(如 `group/tool`)。克隆在其他机器上需要运行 `sync`。

## 只读保证

1. 同步结束后检出内容(`.git` 除外)去掉写权限,中断也会恢复(`trap`)。
2. `remote.origin.pushurl` 设为 `DISABLED`,`git push` 直接失败。
3. 有本地改动时拒绝同步;更新不做 rebase、不产生合并提交。
4. `verify` 可随时核对以上几点。

## Agent 规则

- **不得修改 `references/` 下任何文件**,也不要 `chmod` 解锁或提交其中的内容。需要借鉴时先阅读,再在业务目录里按本项目规范重写,不整段复制。
- 回答中引用参考代码时写明 `references/<名称>/<路径>`。
- 添加私有仓库时只使用用户已配置的 SSH key 或凭证,不在清单、脚本或对话中保存令牌。
- 宿主项目的 lint、format、tsconfig、测试等应排除 `references/`;本 skill 只更新 `.gitignore`,其余提示用户自行处理。

## 常见流程

```bash
sync-reference.sh list
sync-reference.sh add https://github.com/owner/repo.git --branch main
sync-reference.sh sync
sync-reference.sh verify
```

## 从 submodule 迁移

旧方案把参考仓库登记为 submodule(`.gitmodules` + gitlink)。迁移步骤:

1. 先预览:`sync-reference.sh migrate --dry-run`。
2. 确认各检出无未提交改动(有改动的先自行处理),然后执行 `sync-reference.sh migrate`。
3. 脚本会对 `references/` 下每个 submodule:写入清单、把 `.git` 指针文件换成真实 git 目录(保留已有检出与历史,无需重新克隆)、禁用 push、去写权限、`git rm --cached` 移除 gitlink,并清理 `.gitmodules` 与 `.git/config` 中对应段落(为空则删除文件),更新 `.gitignore`。
4. 运行 `sync-reference.sh verify`,再提交 `.references.conf`、`.gitignore`、`.gitmodules` 及 gitlink 删除。
5. 已登记但尚未检出的 submodule 只写入清单,运行 `sync` 即可克隆。

限制:使用相对 URL(`../x.git`)且没有检出的 submodule 需先改成绝对 URL。`references/` 之外的 submodule 不会被处理。
