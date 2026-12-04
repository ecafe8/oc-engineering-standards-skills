# svg-lint（上游 vendored，skill 内唯一副本）

零依赖 SVG house-style 校验器，源自 [bybit-exchange/svg-diagram](https://github.com/bybit-exchange/svg-diagram)（MIT License）。

本副本位于 `help-docs-authoring` skill 的 `tools/svg-lint/`，随 skill 一起提供，不依赖目标项目。目标项目如需在测试中调用，直接引用此路径即可，不要再复制一份。

用于校验流程图 SVG 是否符合 svg-diagram house style（配色三元组、字体栈、box 高度、箭头几何、块间距、CJK 字宽、白底画布等 12 项检查）。流程图目录以 profile 的 `assets.diagrams` 为准。

## 用法

`<skill-dir>` 指 `help-docs-authoring` skill 所在目录，`<diagrams-dir>` 指 profile 中 `assets.diagrams` 的路径：

```bash
node <skill-dir>/tools/svg-lint/bin/svg-lint.mjs <diagrams-dir>/*.svg
node <skill-dir>/tools/svg-lint/bin/svg-lint.mjs diagram.svg --json
```

`0 errors, 0 warnings` 才算通过（warning 视为失败）。

## 门禁

目标项目可以在测试中（如 `bun test`）遍历所有流程图 SVG 并调用本校验器，任何风格回归都会使测试失败。门禁是否接入由目标项目决定，并通过 profile 的 `commands.test` 体现。

## 更新

仅拷贝上游 `tools/svg-lint` 的 `bin/` 与 `lib/`（运行时），不含上游测试 fixtures。升级时重新拷贝这两个目录即可。

