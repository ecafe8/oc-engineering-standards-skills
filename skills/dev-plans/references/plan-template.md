# 计划文件集与模板

计划目录由一个必选文件和若干按需附件组成。模板放在 `assets/templates/`,复制后按需裁剪;本文只说明何时需要哪个文件、怎么互相链接。占位符不是已确认事实,未知项写"待确认"。

## 文件集

| 文件 | 何时需要 | `kind` | 模板 |
|---|---|---|---|
| `plan.md` | 必选 | plan | `assets/templates/plan.md` |
| `checklist.md` | 顶层任务超过约 10 项,或跨阶段、跨会话;拿不准就拆 | checklist | `assets/templates/checklist.md` |
| `ui-sketches.md` | 计划涉及界面 | ui-sketch | `assets/templates/ui-sketches.md` |
| `ui-components.md` | 计划涉及组件选型、新增组件或组件约束 | ui-components | `assets/templates/ui-components.md` |
| `design.md` | 方案需要架构、流程或数据模型说明(可选) | design | `assets/templates/design.md` |
| `verification.md` | 顶层任务超过约 30 项或存在多环境验证矩阵(见 `checklist-and-evidence.md`) | verification | `assets/templates/verification.md` |

## 规模裁剪

- M 规模:`plan.md`,任务内联。任务超过阈值时再拆出 `checklist.md`,并把 `plan.md` 的"阶段与任务"改为一行链接。
- L 规模:`plan.md` + `checklist.md`,按需加附件。
- 小计划不要为了"完整"而建附件;附件只在有对应内容时创建。

## 附件约定

- front matter 为 `kind`、`plan`(指向 `./plan.md`)、`updated`,另可带 `title`。附件不带 `status`,计划状态只在 `plan.md`。
- 附件只引用 `plan.md` 的决策编号,不复制决策结论;冲突时以 `plan.md` 的决策为准,并更新附件。
- `plan.md` 的"方案"一节列出所有附件链接;附件顶部回链 `plan.md`。
- 附件随计划整体归档(见 `archive-closeout.md`)。
- 表格不要做列对齐,避免格式化工具产生整表 diff。

## 各附件写作要求

**checklist.md**:任务写法、状态、证据、进度口径见 `checklist-and-evidence.md`。按阶段分节,编号前缀区分阶段;取消和后置的任务保留在末尾分节。

**ui-sketches.md**:每个界面一节,编号 `S01…` 不复用,写明目的、入口、关联决策、草图、交互与状态(空态、加载态、错误态不适用时写"不适用")。草图放在 `text` 代码块,固定宽度(建议不超过 110 列),中文字符按 2 列对齐,不使用制表符。草图是思路验证,不是像素级设计稿。

**ui-components.md**:每一行都要有用途、来源和关联决策。分为:原则、来源与路径、依赖、直接复用、需要新增(含阶段与优先级)、不引入及原因、候选项(含可观察的纳入条件)、约束(无障碍、动效、主题、目录与命名)。新增依赖前先核对其当前文档,并在 `plan.md` 修订记录注明版本。

**design.md**:只解释"怎么实现",引用决策编号,不重复结论。

**verification.md**:记录多环境验证矩阵与执行明细,不另建任务状态副本;敏感原始日志或截图不入库。

## plan.md 写作要求

- 头部只放 front matter 与一句话目标;不手写进度数字。
- 决策表是"定了什么"的唯一位置,正文其他地方引用决策编号,不重复结论。
- 与既有规则文档的关系要写明:遵循哪些规则,有无例外(例外必须有决策编号)。
- 用户口头确认的内容当次写入,并注明确认日期。
- 只写已核实的事实;推断与未知另列。
