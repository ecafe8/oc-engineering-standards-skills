# 示例:mumu 端侧实时翻译的 e2e 规划

> 本文件是示例。其他项目应复制通用规则(上级目录的各文件),按自身设计文档重写本示例。
> 依据:`docs/plans/2026-11-26-live-translation-architecture.md` §4、§5。
> 当前状态:仓库尚无应用代码,以下目录与用例为规划,落地时以实际工程为准。

## 1. 目录结构(规划)

```
mumu/
  project.yml                      XcodeGen 配置
  Apps/
    Mumu/                          App target,只做组装
  Packages/
    CoreModels/
    AudioKit/                      FileAudioSource、MicAudioSource
    SpeechEngine/                  Apple 实现 + 协议
    Segmentation/
    TranslationEngine/             Apple 实现 + 协议
    Session/
    Features/                      M2 起:悬浮卡、菜单栏、设置;M3 起:播放器
  Tools/
    lab/                           回放 CLI(独立可执行目标)
  Tests/
    CoreTests/                     L0、L1,Swift Testing
  UITests/
    Support/
      AppLauncher.swift
      Waiters.swift
      Identifiers.swift            与产品代码共享的 identifier 常量
    Screens/
      FloatingCaptionScreen.swift  M2
      MenuBarScreen.swift          M2
      LanguagePackScreen.swift     M2
      PlayerScreen.swift           M3
    Specs/
      Caption/
        LiveCaptionTests.swift     M2
        CaptionAppearanceTests.swift  M2
      LanguagePack/
        LanguagePackGuideTests.swift  M2
      Permission/
        PermissionDeniedTests.swift   M2
      Player/
        OfflineSubtitleTests.swift    M3
        SeekAndRateTests.swift        M3
    Fixtures/
      Scenarios/                   场景表 JSON(可选)
  Fixtures/
    Audio/
      en-short-01.wav              M1 起,录制后入库策略待定
      en-short-01.json
      thresholds.json
      baselines/
      README.md                    来源、授权、录制条件
  TestPlans/
    Unit.xctestplan
    Smoke.xctestplan
    Full.xctestplan
    Replay.xctestplan
    Sanitizers.xctestplan
```

- `Fixtures/Audio` 放在仓库根目录,与 `Tests/`、`UITests/` 分开,便于 Lab 与测试共用。
- `Tools/lab` 不被 App 引用,不进入 App 的依赖图。

## 2. 分阶段测试规划

### M1 — Core + Lab(无 UI)

| 层级 | 用例 | 断言要点 |
| --- | --- | --- |
| L0 | Segmenter 切点稳定 | 已确定切点在追加文本后不移动 |
| L0 | TranscriptEvent 语义 | volatile 整体替换;final 之后的 volatile 从其后开始 |
| L0 | 语言包状态机 | installed / downloading / supported / unsupported 之间迁移正确 |
| L1 | FileAudioSource + StubSpeech + StubTranslator 组装 Session | 事件顺序、译文覆盖、无残留 volatile |
| L2 | `lab replay en-short-01 --mode stub` | 结构性指标(见 `pipeline-replay.md`) |
| L2 | `lab replay en-short-01 --mode live` | 首字与句级时延、句数区间、报告生成;语言包缺失则失败并报告资源缺失 |

M1 验收(设计文档 §5):一段英文真实语音,端到端延迟、分句、译文可在报告中量化;单测通过。对应 L2 `live` 报告与 L0/L1 用例。

### M2 — macOS 悬浮字幕卡

| 层级 | 用例 | 替身场景 |
| --- | --- | --- |
| L3 Smoke | 启动后悬浮卡出现,显示双语字幕区域 | `happyPathEnglish` |
| L3 Smoke | 切换"双语 / 仅译文 / 仅原文"后显示结构变化 | `happyPathEnglish` |
| L3 Full | 透明度、字号设置即时生效 | `happyPathEnglish` |
| L3 Smoke | 语言包缺失时显示下载引导,不开始识别 | `languagePackMissing` |
| L3 Smoke | 权限被拒时显示引导,提供打开系统设置入口 | `permissionDenied` |
| L3 Full | 菜单栏开关与快捷键切换悬浮卡显示 | `happyPathEnglish` |
| L2 Smoke | `stub` 回放驱动悬浮卡字幕更新 | 回放夹具 |
| L4 手动 | 真实屏幕录制权限授权与拒绝后重新授权 | 真实环境 |
| L4 手动 | 播放浏览器视频时悬浮卡实时双语字幕 | 真实环境 |
| L4 手动 | 悬浮卡不抢焦点、全屏应用上方可见、鼠标穿透 | 真实环境 |

M2 验收(设计文档 §5):播放浏览器视频,悬浮卡实时双语字幕;权限被拒、语言包缺失有明确引导;不抢焦点。其中"不抢焦点"与"全屏上方可见"只能手动验收。

### M3 — macOS 视频播放器

| 层级 | 用例 | 断言要点 |
| --- | --- | --- |
| L3 Smoke | 导入本地视频,选择离线模式生成字幕 | 字幕条目数大于 0,进度显示完成 |
| L3 Smoke | 导出 SRT / VTT | 文件存在,时间码格式正确,条目数等于最终句数,无空条目 |
| L3 Full | 拖动进度条后当前字幕与播放时间匹配 | seek 到句中间时,当前字幕 id 与时间区间一致 |
| L3 Full | 倍速切换(0.5x、1x、2x)后字幕不错位 | 切换前后当前字幕 id 与时间一致 |
| L2 | 离线模式 `stub` 回放生成的 SRT 与基线对比 | 逐条时间码一致 |
| L4 手动 | 长视频(>30 分钟)离线生成与内存占用 | 手动记录 |

M3 验收(设计文档 §5):本地视频离线生成双语字幕并导出;拖动进度条与倍速下字幕不错位。

## 3. 测试模式场景表(规划)

```
scenario                 权限      语言包        语音替身                 翻译替身
happyPathEnglish         authorized installed    replay:en-short-01      stub
languagePackMissing      authorized unsupported  -                       -
permissionDenied         denied     installed    -                       -
offlineSubtitleEnglish   authorized installed    replay:en-short-01      stub   (M3)
```

## 4. 需要在项目中确认的问题

1. 夹具音频是否入库,以及入库方式(Git LFS 或仅本地保存)。
2. `Replay` 的 `live` 基线按哪台机器测定,是否固定一台开发机。
3. 悬浮面板在 XCUITest 中的查询方式,需在 M2 原型阶段实测确认。
4. `stub` 模式下 `StubTranslator` 的译文格式是否与报告解析兼容。
5. 语言包缺失用例在 `live` 模式下如何制造(卸载语言包不可脚本化,可能只能手动)。
