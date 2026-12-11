---
kind: register
updated: <日期>
---

# 延后登记簿

登记所有"后置、暂缓、待讨论、取消"的事项,范围涵盖计划、缺陷与规则。规则见 skill `dev-plans` 的 `references/deferred-register.md`。已关闭条目的正文见 [archive.md](./archive.md)。

## 总表

| 编号 | 事项 | 范围 | 类型 | 状态 | 优先级 | 重启条件(摘要) |
|---|---|---|---|---|---|---|

## 条目

仅保留 open 与 reopened 条目的正文;关闭后移入 archive.md,本表保留一行并链接。

### DEF-001 <事项>

- 范围:plan            # plan | bug | rule
- 类型:deferred        # deferred | paused | open-question | dropped
- 优先级:中            # 高 | 中 | 低,后接一句理由
- 状态:open            # open | reopened(已转为计划) | closed
- 来源:[<来源名>](<来源路径>) 决策 D<n> / BUG-NNN
- 日期:<日期>
- 原因:<为什么现在不做,一两句>
- 重启条件:<可观察的信号,不写"以后""有空时">
- 现存残留:
  - <代码:路径与函数,说明"无调用方但保留",以及为什么不能当死代码删除>
  - <界面/提示词/文档:已清理或仍存在的相关表述>
- 重启时:<需要做的第一步,可省略>
- 关闭记录:<关闭或转为计划时填:日期、去向>
