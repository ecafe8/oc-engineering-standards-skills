# 布局、配置与 front matter

本文是默认约定。项目已有约定或总览配置块优先;未配置的字段使用默认值。

## 默认布局

```text
docs/
├── plans/
│   ├── README.md        # 总览(tracker):所有计划一行一项,含配置块
│   ├── <slug>-<hash>/   # 一个计划一个目录(命名规则见下文"目录命名")
│   │   ├── plan.md          # 必选
│   │   ├── checklist.md     # 任务超过约 10 项或跨阶段时拆出
│   │   ├── ui-sketches.md   # 涉及界面时
│   │   ├── ui-components.md # 涉及组件选型或约束时
│   │   ├── design.md        # 可选:架构、流程、数据模型
│   │   └── verification.md  # 可选:多环境验证矩阵
│   └── archive/         # 已完成、已取消或历史文档(不再维护)
│       └── <slug>-<hash>/
├── bugs/
│   ├── README.md        # 缺陷总览(tracker)
│   ├── TEMPLATE.md      # 新建条目时复制的模板
│   └── <app>-<hash>/    # 一个应用一个缺陷目录
│       └── BUG-001-<slug>.md
│   └── archive/
├── deferred/
│   ├── README.md        # 延后登记簿:总表 + open/reopened 条目正文
│   └── archive.md       # 已关闭条目的正文
├── glossary/
│   ├── README.md        # 名词解释入口:领域索引、易混淆词、已弃用术语
│   ├── <领域>.md         # 产品语言术语,一个领域一个文件
│   └── identifiers.md   # 代码标识(以代码为准)
├── experience/
│   ├── README.md        # 经验索引:文章列表与按问题查询
│   └── <主题>-guide.md  # 经验文档
└── rules/
    ├── README.md        # 规则索引
    └── <领域>/…         # 规则文档
```

- 目录与文件名用 kebab-case,`<slug>` 描述目标而非日期。
- 计划目录命名,按仓库 `apps/` 下的项目数量决定;上面布局中按单应用书写:
  - 只有一个项目(或没有 `apps/`):`<slug>-<hash>`,如 `chapter-edit-review-3f9a1c2e`。
  - 有多个项目:`<app>-<slug>-<hash>`,`<app>` 是 `apps/` 下的项目目录名。跨应用的计划取主要受影响的应用,其余写入 front matter 的 `apps` 字段。
  - `<slug>` 用 2–4 个词说明功能或目标,让人只看目录列表就能区分计划;不用项目名代替,也不用单独看不出对象的词(如 `update`、`optimize`)。
  - `<hash>` 是新建时生成的 8 位十六进制串,例如 `openssl rand -hex 4`,同一目录内不得重复。
  - 名称一经创建不再改变,包括归档时;链接与引用依赖它。不改动已有的旧目录,触及时再转换。仓库从单应用变为多应用时,旧目录也不改名。
  - 计划 front matter 写 `app: <app>` 字段,单应用仓库同样填写。
- 缺陷目录命名:`<app>-<hash>`,按应用归类,`<hash>` 的生成方式同上。
- 缺陷编号 `BUG-NNN` 不受目录命名影响,全仓库唯一。
- 总览的"入口文件"列允许指向非 `plan.md` 的文件,以兼容已有目录。
- 归档目录位于计划目录之内,巡检时必须排除它。
- 延后登记簿是计划、缺陷、规则共用的唯一登记簿,不属于任何单一类别,因此放在 `docs/deferred/`。已有项目把登记簿放在其他路径或单文件时沿用,通过 `deferred` 字段指向即可。
- 各文件的模板在本 skill 的 `assets/templates/`。
- 术语表以目录为默认形态;已有单文件术语表的项目沿用,通过 `glossary` 字段指向即可,触及时再拆成目录。

## 项目配置块

写在总览(`<plans>/README.md`)的 front matter 里,全部字段可省略。项目特有信息只落在这里,不写进 skill。

```yaml
---
kind: tracker
updated: 2026-01-01
dev-plans:
  plans: docs/plans
  archive: docs/plans/archive
  deferred: docs/deferred
  glossary: docs/glossary
  bugs: docs/bugs
  bug-template: docs/bugs/TEMPLATE.md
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
| `deferred` | 延后登记簿:目录(入口 `README.md`,归档 `archive.md`)或单个文件 | `docs/deferred` |
| `bugs` | 缺陷根目录 | `docs/bugs` |
| `bug-template` | 缺陷条目模板 | `<bugs>/TEMPLATE.md` |
| `rules` | 规则文档根目录 | `docs/rules` |
| `experience` | 经验文档根目录 | `docs/experience` |
| `glossary` | 名词解释:目录(入口 `README.md`)或已有的单文件 | `docs/glossary` |
| `agent-entry` | AI Agent 入口指令文件 | `AGENTS.md` |
| `integrations` | 必须同步维护的外部登记表,每项含 `name`、`path`、`when` | 无 |
| `checks` | 交付前必须执行的检查命令 | 无 |

## 初始化(新仓库或首次引入)

1. 向用户确认路径与上述字段,一次问清。
2. 创建总览(含配置块与分组表)、延后登记簿(`assets/templates/deferred-README.md` 与 `deferred-archive.md`)、规则索引、名词解释(`glossary-README.md`、`glossary-domain.md`、`glossary-identifiers.md`,先收录仓库里已有歧义的核心词,不求一次写全);启用缺陷跟进时创建 `docs/bugs/README.md`(`bugs-README.md`)并把 `bug.md` 复制为 `docs/bugs/TEMPLATE.md`。其余模板见 `assets/templates/`,规则索引见 `rules-docs.md`,总览模板见本文末尾。
3. 在入口指令文件加入两处:一行索引(指向总览、规则索引与名词解释),以及一句约束:"开始实质工作前读计划总览和延后登记簿,按规则索引加载适用的规则,不确定的术语查名词解释;延后、取消、改范围必须登记;引入、改义或弃用术语时同步更新名词解释;计划完成后归档。"
4. 把已有零散计划登记进总览:状态照抄原文并标注"待盘点",不迁移旧格式、不重写旧内容。

## front matter 字段

状态值用英文枚举以便检索,正文语言跟随项目,日期用 ISO 格式。

**计划**

```yaml
---
title: 简短标题
kind: plan
app: server-agents       # 计划所属应用;多应用仓库与目录名中的 <app> 一致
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

**计划附件**(`checklist.md`、`ui-sketches.md`、`ui-components.md`、`design.md`、`verification.md`):

```yaml
---
title: 简短标题
kind: checklist          # checklist | ui-sketch | ui-components | design | verification
plan: ./plan.md
updated: 2026-01-01
---
```

附件不带 `status`,计划状态只在 `plan.md`。

**缺陷**:`kind: bug`、`id`、`status`、`severity`、`updated`,另有 `found-in`、`fixed-in`、`plan`、`deferred`,详见 `bug-tracking.md`。

**规则文档**:`kind: rule`、`status: current | draft | retired`、`scope`、`enforced-by`、`updated`,详见 `rules-docs.md`。

**延后登记簿**:`kind: register`、`updated`。

**名词解释**:领域文件与入口为 `kind: glossary`,代码标识表为 `kind: glossary-identifiers`,均带 `updated`,详见 `glossary.md`。

**总览**(计划总览、缺陷总览):`kind: tracker`、`updated`、`dev-plans` 配置块。

`kind` 取值汇总:plan、checklist、ui-sketch、ui-components、design、verification、bug、register、tracker、rule、experience、glossary、glossary-identifiers。项目已有的其他取值沿用,触及时再转换。

## 旧文档转换(触及即转换)

仅在因实质修改或盘点而触及某篇旧文档时,把原来的 `> 状态:…` 行转为 front matter,并把其中仍有价值的说明(决策日期、待确认事项)保留在正文开头。不批量改写没有触及的文档。

## 巡检命令

路径用配置值替换;以下为 POSIX 工具写法,有 `rg` 时可等价替换。

```bash
# 各计划状态(排除归档;附件没有 status,不会出现)
grep -rn "^status:" <plans> --include=*.md --exclude-dir=archive

# 缺少 status 的计划入口(只检查 plan.md,附件不带 status;入口非 plan.md 的旧计划另行检查)
find <plans> -name plan.md -not -path '*/archive/*' -exec grep -L "^status:" {} +

# 附件缺少 plan 回链或回链失效(人工核对输出的路径是否存在)
grep -rn "^plan:" <plans> --include=*.md --exclude-dir=archive

# 已完成但尚未归档
grep -rln "^status: done" <plans> --include=*.md --exclude-dir=archive

# 延后条目(目录形式用 <deferred>/README.md,单文件形式用该文件)
grep -n "^### DEF-" <deferred>/README.md

# 缺陷条目状态与其延后链接
grep -rn "^status:\|^deferred:" <bugs> --include=BUG-*.md --exclude-dir=archive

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

本表是计划清单的唯一入口。状态以各计划 front matter 为准;延后事项见 [延后登记簿](<延后登记簿路径>);缺陷见 [缺陷登记](<缺陷总览路径>);规则文档见 [规则索引](./<规则索引路径>)。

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
