# 布局、配置与 front matter

本文是默认约定。项目已有约定或总览配置块优先;未配置的字段使用默认值。

## 默认布局

```text
docs/
├── plans/
│   ├── README.md        # 总览(tracker):所有计划一行一项,含配置块
│   ├── deferred.md      # 延后登记簿
│   ├── <slug>/          # 一个计划一个目录
│   │   ├── plan.md
│   │   ├── checklist.md # L 规模才拆出
│   │   └── …            # 设计、草图等附件
│   └── archive/         # 已完成、已取消或历史文档(不再维护)
│       └── <slug>/
├── experience/
│   ├── README.md        # 经验索引:文章列表与按问题查询
│   └── <主题>-guide.md  # 经验文档
└── rules/
    ├── README.md        # 规则索引
    └── <领域>/…         # 规则文档
```

- 目录与文件名用 kebab-case,`<slug>` 描述目标而非日期。
- 总览的"入口文件"列允许指向非 `plan.md` 的文件,以兼容已有目录。
- 归档目录位于计划目录之内,巡检时必须排除它。

## 项目配置块

写在总览(`<plans>/README.md`)的 front matter 里,全部字段可省略。项目特有信息只落在这里,不写进 skill。

```yaml
---
kind: tracker
updated: 2026-01-01
dev-plans:
  plans: docs/plans
  archive: docs/plans/archive
  deferred: docs/plans/deferred.md
  rules: docs/rules
  agent-entry: AGENTS.md
  integrations:
    - name: 测试覆盖登记
      path: path/to/coverage-plan.md
      when: 新增或修改用户可见功能时登记,通过后勾选
  checks:
    - <提交前必须通过的命令>
---
```

| 字段 | 含义 | 默认值 |
|---|---|---|
| `plans` | 计划根目录 | `docs/plans` |
| `archive` | 归档目录 | `<plans>/archive` |
| `deferred` | 延后登记簿 | `<plans>/deferred.md` |
| `rules` | 规则文档根目录 | `docs/rules` |
| `experience` | 经验文档根目录 | `docs/experience` |
| `agent-entry` | AI Agent 入口指令文件 | `AGENTS.md` |
| `integrations` | 必须同步维护的外部登记表,每项含 `name`、`path`、`when` | 无 |
| `checks` | 交付前必须执行的检查命令 | 无 |

## 初始化(新仓库或首次引入)

1. 向用户确认路径与上述字段,一次问清。
2. 创建总览(含配置块与分组表)、延后登记簿、规则索引。模板见 `deferred-register.md`、`rules-docs.md` 与本文末尾。
3. 在入口指令文件加入两处:一行索引(指向总览与规则索引),以及一句约束:"开始实质工作前读计划总览和延后登记簿,按规则索引加载适用的规则;延后、取消、改范围必须登记;计划完成后归档。"
4. 把已有零散计划登记进总览:状态照抄原文并标注"待盘点",不迁移旧格式、不重写旧内容。

## front matter 字段

状态值用英文枚举以便检索,正文语言跟随项目,日期用 ISO 格式。

**计划**

```yaml
---
title: 简短标题
status: draft            # draft | confirmed | active | done | paused | dropped
updated: 2026-01-01
size: M                  # M | L
deferred: [DEF-001]      # 关联的延后条目,可省略
supersedes: []           # 取代的计划,可省略
superseded-by: null      # 被谁取代,可省略
archived: null           # 归档日期,仅归档后出现
outcome: null            # 归档时的结果:done | dropped
---
```

| status | 含义 |
|---|---|
| draft | 草案,范围或方案未确认 |
| confirmed | 决策已确认,尚未开始实施 |
| active | 实施中 |
| done | 实施与验收完成 |
| paused | 已暂缓,重启条件见登记簿 |
| dropped | 已取消或废弃 |

**规则文档**:`kind: rule`、`status: current | draft | retired`、`scope`、`enforced-by`、`updated`,详见 `rules-docs.md`。

**延后登记簿**:`kind: register`、`updated`。

**总览**:`kind: tracker`、`updated`、`dev-plans` 配置块。

## 旧文档转换(触及即转换)

仅在因实质修改或盘点而触及某篇旧文档时,把原来的 `> 状态:…` 行转为 front matter,并把其中仍有价值的说明(决策日期、待确认事项)保留在正文开头。不批量改写没有触及的文档。

## 巡检命令

路径用配置值替换;以下为 POSIX 工具写法,有 `rg` 时可等价替换。

```bash
# 各计划状态(排除归档)
grep -rn "^status:" <plans> --include=*.md --exclude-dir=archive

# 缺少 front matter 状态的计划文档
grep -rL "^status:" <plans> --include=*.md --exclude-dir=archive

# 已完成但尚未归档
grep -rln "^status: done" <plans> --include=*.md --exclude-dir=archive

# 延后条目
grep -n "^### DEF-" <deferred>

# 移动或归档后,查找旧路径的残留引用
grep -rn "<旧路径>" . --include=*.md --include=*.ts --include=*.tsx --include=*.json \
  --exclude-dir=node_modules --exclude-dir=.git
```

## 总览模板

```markdown
---
kind: tracker
updated: <日期>
dev-plans:
  # 按需覆盖,见上表
---

# 计划总览

本表是计划清单的唯一入口。状态以各计划 front matter 为准;延后事项见 [deferred.md](./deferred.md);规则文档见 [规则索引](./<规则索引路径>)。

## 进行中

| 计划 | 入口 | 状态 | 下一步 | 延后 |
|---|---|---|---|---|

## 已确认待实施 / 草案 / 已暂缓

| 计划 | 入口 | 状态 | 说明 |
|---|---|---|---|

## 最近归档

| 计划 | 归档日期 | 结果 | 位置 |
|---|---|---|---|
```
