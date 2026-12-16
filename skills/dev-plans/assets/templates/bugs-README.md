---
kind: tracker
updated: <日期>
dev-plans:
  bugs: docs/bugs
  bug-template: docs/bugs/TEMPLATE.md
---

# 缺陷登记

本表是缺陷清单的唯一入口。通用规则见 skill `dev-plans` 的 `references/bug-tracking.md`;暂缓与不修的缺陷登记到[延后登记簿](<延后登记簿路径>),范围填 `bug`。

新建缺陷:进入(或新建)所属应用的缺陷目录 `<app>-<hash>/`,复制 [TEMPLATE.md](./TEMPLATE.md) 为其中的 `BUG-NNN-<slug>.md`,编号取下表最大值加一。目录命名规则见 skill `dev-plans` 的 `references/layout-and-config.md`。

状态:`open` 未着手 · `investigating` 排查中 · `fixed` 已修复待验证 · `verified` 验证通过 · `closed` 已关闭 · `deferred` 暂缓 · `wontfix` 不修。

## 进行中

| 编号 | 标题 | 严重度 | 状态 | 关联 | 更新 |
|---|---|---|---|---|---|

## 已关闭

| 编号 | 标题 | 严重度 | 关闭日期 | 关联提交 |
|---|---|---|---|---|
