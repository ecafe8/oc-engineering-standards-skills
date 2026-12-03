# e2e 模板

把本目录复制到项目中作为 e2e 目录的起点,再按下面的步骤替换占位内容。

## 复制

```bash
cp -R <skill-dir>/templates/e2e <project>/<e2e-dir>
cp <project>/<e2e-dir>/e2e.local.example.jsonc <project>/<e2e-dir>/e2e.local.jsonc
```

## 替换占位

| 位置 | 替换为 |
|---|---|
| `e2e.local.jsonc` | 测试库地址、外部模型(可删除) |
| `playwright.config.ts` | 开发启动命令、`/login` 等不依赖数据库的页面、外部依赖环境变量接线(TODO) |
| `support/env.ts` | `APP_PORT` |
| `support/global-setup.ts` | 迁移命令(可执行文件 + 参数数组)、种子命令(如需要) |
| `fixtures/test.ts` | 注册接口路径 `/api/auth/sign-up/email` |
| `README.md` | `<e2e-dir>` 与运行命令 |

e2e 目录若不直接位于项目根下,还需调整 `playwright.config.ts` 中的 `APP_ROOT`。

## 外部依赖(stub / 真实服务)

模板只提供配置字段(`llmBaseUrl`、`llmModel`、`llmStrict`,对应 `E2E_LLM_*` 环境变量)。stub 服务、启动探测与降级逻辑需按 SKILL.md「外部依赖」一节自行实现,并在 `webServer.env` 中把应用的外部依赖配置指向 stub 或真实服务。

## 依赖

- `@playwright/test`
- `jsonc-parser`(读取本地配置)
- Node 20.11+ 或 Bun(`import.meta.dirname`)
- 系统中可执行的 `psql`(globalSetup 重建库)
- PostgreSQL 13+(`DROP DATABASE ... WITH (FORCE)`);连接角色需有 CREATEDB 权限,并能访问 `postgres` 维护库

## 忽略规则

加入项目的 `.gitignore`:

```gitignore
/<e2e-dir>/e2e.local.json
/<e2e-dir>/e2e.local.jsonc
/<e2e-dir>/test-results
/<e2e-dir>/playwright-report
```

## 验证

```bash
git check-ignore -v <e2e-dir>/e2e.local.jsonc   # 应有输出
bunx tsc --noEmit                               # 应通过(e2e 目录需纳入 tsconfig)
bunx playwright test --config <e2e-dir>/playwright.config.ts   # 运行 e2e
```
