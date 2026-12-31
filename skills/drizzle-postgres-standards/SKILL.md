---
name: drizzle-postgres-standards
description: Drizzle ORM + PostgreSQL 规范:packages/db 独立包或分层结构、每表一文件 snake_case、pgTable 新版数组索引语法(禁废弃对象语法)、连接池工厂与预算、独立迁移脚本与 Biome 忽略策略、事务执行器与行锁并发。适用于设计或修改 Drizzle schema、PostgreSQL 迁移、数据库连接池与持久化层。
---

# Drizzle ORM + PostgreSQL 规范

适用于使用 **Drizzle ORM + PostgreSQL(`node-postgres` / `pg`)** 的 Node/TypeScript 全栈与后端项目。与具体 Web 框架(TanStack Start / Next.js / Hono / Worker)解耦。

## 核心原则

1. **Schema 单一真源**:所有业务表结构、索引、唯一约束与导出类型集中在 Drizzle schema 中维护,禁止手写游离的 DDL 变更。
2. **迁移与运行解耦**:通过 `drizzle-kit generate` 生成版本化 SQL 迁移并入库,部署时由独立迁移脚本先执行,应用进程启动期不自动跑 schema 变更。
3. **连接池预算受控**:长驻服务使用有界连接池(`Pool`),一次性脚本用单连接用完即关;长连接(如 SSE / `LISTEN`)严禁占用业务连接池。
4. **现代 API 约束**:严格使用 Drizzle 新版 `pgTable` 数组回调语法,避免已废弃的对象回调写法。

## 目录结构

Monorepo 推荐独立数据库包(`packages/db`),独立单仓可将对应结构放在 `src/db/`:

```
packages/db/                      # 或单仓 src/db/
├── src/
│   ├── schemas/                  # 每表一文件,snake_case 命名
│   │   ├── index.ts              # 统一聚合导出全部表与关系
│   │   ├── users.ts
│   │   └── projects.ts
│   ├── domain/                   # 纯领域校验/枚举常量/类型(可安全供客户端导入)
│   ├── client.ts                 # createDatabase / createDbPool / withDatabase
│   └── index.ts                  # 包统一入口
├── migrations/                   # drizzle-kit 生成的 SQL 与 meta/_journal.json
└── drizzle.config.ts
```

## Schema 编写规范

### 1. `pgTable` 第三参数必须使用数组(禁止对象形式)

Drizzle 新版 API 要求索引与约束回调返回数组,对象形式已废弃:

```ts
// ✅ 正确:数组形式
import { index, pgTable, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";

export const projects = pgTable(
  "projects",
  {
    id: text("id").primaryKey(),
    ownerId: text("owner_id").notNull(),
    slug: text("slug").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("projects_owner_id_idx").on(t.ownerId),
    uniqueIndex("projects_owner_slug_uidx").on(t.ownerId, t.slug),
  ],
);

// ❌ 禁止:已废弃的对象形式
// (t) => ({ ownerIdx: index("projects_owner_id_idx").on(t.ownerId) })
```

### 2. 命名与列类型约定

- **表名与数据库列名**:统一 `snake_case`(如 `owner_id`、`created_at`);TypeScript 字段名使用 `camelCase`(如 `ownerId`、`createdAt`)。
- **每表一文件**:表文件放 `src/schemas/<table-name>.ts`,在 `src/schemas/index.ts` 集中导出,便于 `drizzle({ client, schema })` 挂载。
- **时间戳**:统一使用 `timestamp("...", { withTimezone: true })`(`timestamptz`),避免跨时区歧义。
- **枚举与状态集合**:优先用 `text` 列 + 应用层 Zod / `as const` 联合类型(变更枚举值无需 `ALTER TYPE` 锁表);仅在确需数据库级强约束时使用 `pgEnum`。
- **索引覆盖**:外键列、高频过滤列(如 `owner_id`、`world_id`)、游标补发列(如 `(user_id, seq)`)与定期清理列(`created_at`)必须建索引。

## 客户端与连接池模式 (`src/client.ts`)

```ts
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { drizzle } from "drizzle-orm/node-postgres";
import { Client, Pool, type PoolConfig } from "pg";
import * as schema from "./schemas";

export type AppDatabase = NodePgDatabase<typeof schema>;
export type DbTransaction = Parameters<Parameters<AppDatabase["transaction"]>[0]>[0];
export type DbExecutor = AppDatabase | DbTransaction;

export function createDatabase(client: Client | Pool): AppDatabase {
  return drizzle({ client, schema });
}

/** 长驻服务(Web / Worker)使用,max 由环境变量按连接池预算配置。 */
export function createDbPool(connectionString: string, options?: Partial<PoolConfig>): Pool {
  return new Pool({
    connectionString,
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
    keepAlive: true,
    ...options,
  });
}

/** 一次性脚本与运维任务使用,执行完毕立即关闭连接。 */
export async function withDatabase<T>(
  connectionString: string,
  run: (db: AppDatabase) => Promise<T>,
): Promise<T> {
  const client = new Client({ connectionString });
  await client.connect();
  try {
    return await run(createDatabase(client));
  } finally {
    await client.end();
  }
}
```

- **连接池预算**:Web、Worker、队列后端与独立 `LISTEN` 连接共同计入 PostgreSQL `max_connections`;连接池上限通过 `config/env` 配置(如 `DB_POOL_MAX`),不写死不可控的大数值。
- **单实例复用**:应用进程内复用同一个 `Pool` 实例,禁止在每次请求里 `new Pool()`。

## 迁移工作流与避坑

### 1. 配置 (`drizzle.config.ts`)

```ts
import { defineConfig } from "drizzle-kit";
import "dotenv/config";

export default defineConfig({
  schema: "./src/schemas/index.ts",
  out: "./migrations",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_URL ?? "",
  },
  verbose: true,
  strict: true,
});
```

### 2. 生成与执行

- **生成迁移**:修改 schema 后运行 `drizzle-kit generate`,审阅生成的 SQL(特别是 `DROP` / `ALTER` / 锁表操作)后与代码一起提交。
- **禁止生产环境使用 `drizzle-kit push`**:生产与测试环境一律运行版本化迁移脚本:

```ts
// scripts/migrate.ts
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import "dotenv/config";

const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
try {
  await migrate(drizzle({ client: pool }), { migrationsFolder: "./packages/db/migrations" });
} finally {
  await pool.end();
}
```

- **隔离非业务 schema**:若同库存在队列(如 BullMQ 的 `bullmq` schema)等第三方表,使用独立迁移步骤,不纳入 Drizzle schema 管理。
- **Formatter 必须忽略 `migrations/`**:在 Biome / Prettier 配置中排除 `migrations/` 目录,防止每次 lint 改写历史快照与 `meta/_journal.json`。

## 事务、并发与测试

- **统一执行器参数**:可被外层事务组合的写入函数接收 `executor: DbExecutor = db`,避免强制开启嵌套事务或丢失原子性。
- **多表一致与事件发布**:涉及多表写入、余额/配额扣减或强一致实时事件时,必须包裹在 `db.transaction(async (tx) => ...)` 中。
- **并发冲突检测**:更新易冲突实体(如协同编辑正文、状态机流转)时,在事务内用 `.for("update")` 加行锁后比对 `baseUpdatedAt` / `version`,不一致时抛 `ConflictError`,禁止静默覆盖。
- **测试策略**:
  - Service 单元测试 mock `db` 验证业务分支。
  - 集成与 E2E 测试连接专用测试库(`E2E_DATABASE_URL`),每次运行前清理并重新执行迁移,确保测试间零污染。

## 校验

- 修改任意 schema 后:确认已运行 `db:generate`、审阅 SQL、`pgTable` 第三参数全为数组、必要索引齐全。
- 运行 `tsc --noEmit`、迁移脚本(针对空库与已有库)与相关测试,确认无漂移与类型报错。
