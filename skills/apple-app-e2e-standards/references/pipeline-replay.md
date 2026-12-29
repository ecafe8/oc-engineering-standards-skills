# 音频与管线回放 e2e

适用于没有 UI 或 UI 尚未就绪的阶段(例如 mumu 的 M1 Core + Lab),也适用于 UI 层之下的真实音频链路验证。

## 目标

用录制的真实语音驱动完整管线(音频源 → 识别 → 分句 → 翻译 → 字幕事件),输出可量化的报告,用于验收与回归对比。

## 入口

- 通过 Lab CLI(例如 `lab replay --input <wav> --scenario <name> --report <dir>`)运行,或由 e2e test target 读取夹具后调用同一入口。两者使用同一套管线代码。
- Lab 是独立可执行目标,不被 App 引用。
- 识别与翻译使用真实系统框架时,运行结果非确定,断言只针对区间与结构。

## 夹具格式

```
Fixtures/Audio/
  en-short-01.wav          录制音频
  en-short-01.json         标注
  README.md                来源、授权、录制条件
```

标注 JSON 示例字段:

```json
{
  "id": "en-short-01",
  "language": "en-US",
  "durationSeconds": 42.5,
  "sampleRate": 16000,
  "channels": 1,
  "speakerCount": 1,
  "expectedSentenceRange": [8, 12],
  "referenceTranslationPath": "en-short-01.ref.txt"
}
```

- `referenceTranslationPath` 可选,仅用于离线质量评估,不作为 e2e 的通过条件。
- 音频格式以管线输入要求为准,不匹配时由 AudioKit 转换,不在测试里手动转换。
- 音频体积与入库策略由项目决定,并在 `Fixtures/Audio/README.md` 中写明。

## 断言

每条夹具至少断言以下结构性指标:

| 指标 | 断言 |
| --- | --- |
| 运行完成 | 管线正常结束,无未处理错误 |
| 最终句数 | 落在 `expectedSentenceRange` 内 |
| 最终事件 | 结束后不存在残留的 volatile 文本 |
| 句子顺序 | 最终句的时间戳单调递增且不重叠 |
| 翻译覆盖 | 每个最终句都有译文事件,数量一致 |
| 切点稳定 | 已输出的分句切点不被后续事件改写 |
| 首字时延 | 小于 `thresholds.json` 中的阈值 |
| 句级时延 | p50、p90 小于阈值 |

阈值文件:`Fixtures/Audio/thresholds.json`,由项目在真机或指定机型上测定基线后写入,阈值变化必须在提交说明中解释。

## 报告

每次运行生成两个文件,输出到 `--report` 目录:

- `report.json`:机器可读,包含夹具 id、系统版本、Xcode 版本、设备型号、各项指标、运行模式(stub 或真实框架)。
- `report.md`:人类可读,用于 PR 评论与验收记录。

报告只包含计数、时延、语言码与状态码,**不包含识别文本或译文**(见 `privacy-and-reports.md`)。

## 调试用 trace

- 时间线 trace(事件类型、时间戳、句子序号、字符数)默认开启,不含文本。
- 含文本的 trace 仅在本地通过显式参数开启(例如 `--trace-text`),输出到项目忽略的本地目录,不得进入 CI 产物或 PR 评论。

## 运行模式

| 模式 | 识别 | 翻译 | 用途 |
| --- | --- | --- | --- |
| `stub` | 录制结果回放 | 固定译文 | CI 门禁,确定性结构检查 |
| `live` | 系统识别框架 | 系统翻译框架 | 本地或夜间,验证真实时延与分句 |

- 报告必须注明模式。`live` 结果不作为 CI 通过的唯一依据,需与基线对比。
- `live` 需要的语言包未安装时,用例报告"资源缺失"并失败,不静默降级为 `stub`(与 Web e2e 外部依赖降级为 stub 的策略不同:端侧识别/翻译管线静默降级会掩盖真实资源与性能问题)。

## 回归对比

- 每次 `live` 运行生成的 `report.json` 与基线对比,时延超过阈值的 10% 视为回归,需要说明。
- 基线文件放在 `Fixtures/Audio/baselines/`,按机型与系统版本分文件。
