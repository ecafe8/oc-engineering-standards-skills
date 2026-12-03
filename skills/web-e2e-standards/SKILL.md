---
name: web-e2e-standards
description: Playwright 端到端测试通用规范:独立测试数据库(强制专用库名、每次运行重建)、外部依赖(如 LLM 或第三方 API)的 stub 与可选真实服务切换及降级、登录 fixture(API 注入会话,不走 UI)、web-first 断言与定位器策略、写入/审批类用例的不变量、Playwright 配置要点、运行与提交前检查。适用于任意 Web 项目中新增、修改、评审 e2e 用例或其支撑代码(playwright.config、fixtures、support/)。
---

# Web E2E 测试规范

本规范与具体项目无关。使用时把 `<...>` 占位项替换为项目的实际路径、命令与环境变量;项目专属约定只写在末尾的「项目适配」一节。

## 从模板开始

新项目直接复用 `templates/e2e/`,它包含配置加载、数据库重建、浏览器检查、登录 fixture 与冒烟用例的最小骨架。外部依赖的 stub 与探测/降级需按项目实现(见「外部依赖」)。复制与替换步骤见 `templates/README.md`。

## 目录约定

```
<e2e-dir>/
  e2e.config.ts                       # 可提交:默认值与配置加载(不含密钥)
  e2e.local.example.jsonc             # 可提交:本地配置模板(带注释)
  e2e.local.jsonc | e2e.local.json    # 本机真实值,被 git 忽略,二者只能存在一个
  specs/<domain>/<behavior>.spec.ts   # 按业务域和行为组织
  fixtures/                           # test.extend 扩展(登录态、数据准备)
  support/                            # globalSetup、数据库重建、外部依赖 stub、浏览器检查
  README.md                           # 运行命令与配置说明
```

- 仅使用 Playwright 运行 e2e。单元测试框架(Vitest、Jest 等)的 include 规则只匹配单元测试文件,不收录 e2e 目录。
- e2e 使用独立脚本(如 `test:e2e`),不并入默认 `test`,因为它需要数据库与浏览器。配置在 e2e 目录内时,脚本需显式指定:`playwright test --config <e2e-dir>/playwright.config.ts`。
- 首次安装浏览器:`npx playwright install chromium`(或 `bunx playwright install chromium`)。配置加载时检查浏览器是否存在,缺失则报错并打印安装命令(见模板 `support/browser.ts`)。

## 配置文件

e2e **不读取 `.env`**,避免误用开发环境的变量。所有 e2e 配置集中在 `e2e.config.ts` 与本地 JSONC 文件中。

- **默认值**:写在 `e2e.config.ts` 中,可提交,不含密钥。
- **本地值**:`e2e.local.jsonc` 或 `e2e.local.json`,被 git 忽略。两者只能存在一个,同时存在时加载直接报错。
- **解析**:用 `jsonc-parser` 解析。支持注释与尾逗号,纯 JSON 同样有效。解析失败时报错并给出位置。
- **优先级**(高 → 低):启动时已有的环境变量(CI Secrets)> 本地文件 > 默认值。
- **生效方式**:加载 `e2e.config.ts` 时把结果写入 `process.env` 的 `E2E_*` 变量。`support/` 与 playwright 配置读取这些变量,无需改动。

本地文件的字段示例(模板见 `e2e.local.example.jsonc`):

```jsonc
{
  // 专用测试库地址,库名必须以 _e2e 结尾
  "databaseUrl": "postgresql://user:password@localhost:5432/<app>_e2e",
  // 外部 OpenAI 兼容服务,删除本行则使用 stub
  "llmBaseUrl": "http://<host>:11434/v1",
  "llmModel": "<model>",
  // true:外部模型不可用时直接失败
  "llmStrict": false,
}
```

**使用步骤**
1. 复制模板:`cp <e2e-dir>/e2e.local.example.jsonc <e2e-dir>/e2e.local.jsonc`。
2. 填写真实值。
3. 确认被忽略:`git check-ignore -v <e2e-dir>/e2e.local.jsonc`。

**忽略规则**(加入项目的 `.gitignore`):

```gitignore
/<e2e-dir>/e2e.local.json
/<e2e-dir>/e2e.local.jsonc
```

**注意**:shell 中残留的 `E2E_*` 环境变量会覆盖本地文件。切换配置前应先检查 `env | grep E2E_`。CI 中需要覆盖时,直接使用 CI Secrets 注入环境变量即可。

## 测试数据库

- 在配置中指定 `databaseUrl`(见「配置文件」)。启动前校验库名后缀(如 `*_e2e`),不符合则直接报错。**禁止指向开发库或生产库**。
- globalSetup 每次运行先删除并重建测试库(如 `DROP DATABASE ... WITH (FORCE)`),再执行迁移与种子数据。用例之间不共享数据。
- 若项目有首次初始化向导等门禁,globalSetup 写入完成标记跳过它,并由单独用例覆盖向导本身。

## 外部依赖(LLM / 第三方 API)

- 默认使用 stub 服务模拟依赖的协议,覆盖流式、工具调用、embedding 等确定性输出。测试中不调用计费服务。
- stub 按规则匹配输入,未命中时返回默认回复。规则集中维护在一处。
- 可选真实服务通过配置项 `llmBaseUrl`、`llmModel` 指定(对应环境变量 `E2E_<X>_BASE_URL`、`E2E_<X>_MODEL`)。启动时探测其可用性,并确认模型存在。
- 不可达或模型不存在时降级为 stub,并打印警告。设置 `llmStrict: true`(或 `E2E_<X>_STRICT=1`)时直接失败。
- 断言必须同时适用于 stub 与真实服务:只断言结构、状态与数据库变化,不断言具体生成文字。需要确定内容时使用 stub 规则。
- 真实服务的回归测试需显式运行,不作为默认 CI 门禁。
- stub 服务、启动探测与降级逻辑按项目实现:模板只提供配置字段(`llmBaseUrl`、`llmModel`、`llmStrict`)与对应的 `E2E_<X>_*` 环境变量。实现后在 `webServer.env` 中把应用的外部依赖配置指向 stub 或真实服务。

## 用例编写

- 登录态由 fixture 封装:通过 API 注册或登录一次性账号,并注入 cookie 或 token,不在每个用例里走 UI 登录。账号使用随机后缀,用例之间互不依赖。
- 定位器优先 `getByRole`、`getByLabel`,其次 `getByTestId`(`data-testid`)。避免依赖 class 或第三方组件库的内部 DOM。
- 使用 web-first 断言(`expect(locator).toBeVisible()`、`toHaveURL` 等)。禁止 `waitForTimeout` 与固定 sleep。
- 不用 `test.skip` 掩盖不稳定用例。确需暂缓时使用 `test.fixme(true, "原因")` 并附说明。
- 断言不依赖时间戳或 `setTimeout` 的精确相等。

## 写入类与需确认操作的不变量

凡涉及写库、权限、数据归属或需要人工确认的操作,用例必须覆盖以下几点:

- 确认前,数据库写入数为 0;
- 取消或拒绝不产生任何写入;
- 刷新页面后,状态完整还原;
- 乐观并发冲突(如 `updatedAt`、版本号不匹配)被拒绝,并给出用户反馈;
- 重复提交同一确认动作是幂等的;
- 访问其他用户的数据被拒绝。

## 配置要点

- `webServer.url` 指向不依赖数据库的页面(如 `/login` 或健康检查路由)。Playwright 先启动 webServer、后执行 globalSetup,若首页会查库,则此时库尚未就绪。
- webServer 的环境变量显式覆盖端口、数据库连接、应用 URL 等,避免 `.env` 中的值被误透传。
- 设置 `reuseExistingServer: false`,保证连接的是测试服务而非开发服务。
- 产物目录(`test-results`、`playwright-report`)加入 `.gitignore`。
- 失败时保留 trace(CI 首次重试时采集,本地失败即保留)、截图与视频。CI 允许 1 次重试。

## CI

- 安装浏览器并带系统依赖:`npx playwright install --with-deps chromium`。
- 提供专用测试数据库服务(如 PostgreSQL 13+ 容器),确保 `psql` 可用;用 CI Secrets 注入 `E2E_DATABASE_URL` 等变量。
- `forbidOnly` 与 1 次重试已在模板配置中按 `process.env.CI` 启用;真实服务回归不作为默认 CI 门禁。

## 提交前

- 对 e2e 目录运行项目使用的格式化与 lint 工具(Biome、ESLint 或 Prettier)。
- e2e 目录纳入 tsconfig 后,运行 `tsc --noEmit`。
- 至少运行一次 e2e,并在提交说明中注明使用的模式(stub 或真实服务)。

## 项目适配(复制后填写)

以下内容按项目填写。通用规则保持不变。

- 测试库配置字段与库名后缀:
- 外部依赖清单与对应配置字段:
- stub 服务与探测/降级的实现位置:
- 登录 fixture 使用的接口:
- 写入类与确认类操作的具体断言对象:
- 运行命令:
