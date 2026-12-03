# e2e

Playwright 端到端测试。规范见 `web-e2e-standards` 技能。

## 前置条件

- Node 20.11+ 或 Bun;系统可执行 `psql`;PostgreSQL 13+(重建测试库使用 `WITH (FORCE)`,角色需有 CREATEDB 权限)。
- 首次安装浏览器:`npx playwright install chromium`(或 `bunx playwright install chromium`)。

## 配置

本目录不读取 `.env`。优先级:启动时已有的环境变量 > `e2e.local.jsonc` > `e2e.config.ts` 默认值。

```bash
cp e2e.local.example.jsonc e2e.local.jsonc
```

- `databaseUrl`:专用测试库,库名必须以 `_e2e` 结尾,禁止指向开发库或生产库。
- `llmBaseUrl` / `llmModel`:可选的真实外部服务,删除则使用 stub。stub 与探测/降级按项目实现,并在 `playwright.config.ts` 的 `webServer.env` 中接线。
- `e2e.local.jsonc` 被 git 忽略,不要提交真实值。

## 运行

每次运行会先删除并重建测试库,再执行迁移。在项目根目录:

```bash
bunx playwright test --config <e2e-dir>/playwright.config.ts
```

建议在 package.json 中添加脚本:`"test:e2e": "playwright test --config <e2e-dir>/playwright.config.ts"`。

调试:`--headed`(有头)、`--ui`(UI 模式)、`--debug`(单步)、`--trace on`(强制采集 trace)。

## 产物

`test-results/`、`playwright-report/` 已被 git 忽略。失败时自动保留截图、视频与 trace,打开 `playwright-report/index.html` 查看报告。
