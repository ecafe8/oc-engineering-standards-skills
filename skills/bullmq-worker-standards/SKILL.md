---
name: bullmq-worker-standards
description: BullMQ 后台任务与独立 Worker 进程规范:同仓同镜像双进程(Web 只投递 Queue、Worker 独立消费)、PostgreSQL/Redis 后端工厂、独立队列迁移、esbuild 独立打包、Zod 负载校验、幂等与 UnrecoverableError、upsertJobScheduler 定时调度、启动孤儿恢复与优雅退出。适用于包含耗时异步任务或定时维护任务的 Node/TypeScript 全栈项目。
---

# BullMQ 后台任务与独立 Worker 进程规范

适用于使用 **BullMQ**(支持 PostgreSQL 后端或 Redis 后端)承载耗时异步任务、流水线或定时维护任务的 Node/TypeScript 全栈项目。

## 核心原则

1. **进程职责分离**:Web 进程只创建 `Queue` 投递任务,**严禁在 Web 进程内启动重型 `Worker` 消费**;独立 Worker 进程专职消费任务与定时调度,避免耗时计算阻塞 HTTP/SSR 响应。
2. **同仓同镜像,不同启动命令**:Worker 与 Web 共享同一代码库、领域服务(`modules/*/services/`)与共享包(`packages/*`),通过独立入口(`src/worker/index.ts`)构建与运行。
3. **队列基础设施与业务数据解耦**:使用 PostgreSQL 后端时,队列使用独立 schema(如 `bullmq`),由 BullMQ 自带迁移脚本管理,**不混入 Drizzle 等业务 ORM 迁移**。
4. **任务必须幂等、可重试、可恢复**:任何任务都可能因进程重启或超时被重投;必须区分临时故障(允许重试)与永久错误(`UnrecoverableError`),并在启动时恢复异常中断的孤儿状态。

## 目录与脚本约定

```
apps/<web-app>/
├── src/
│   ├── modules/
│   │   └── queue/
│   │       └── index.ts          # 队列名常量、连接配置、createQueue / createWorker 统一工厂
│   └── worker/
│       └── index.ts              # Worker 进程唯一入口(注册消费者、定时调度、启动恢复、优雅退出)
├── scripts/
│   └── queue-migrate.ts          # 队列 schema 独立迁移脚本(PG 后端必填)
└── package.json                  # build:worker / dev:worker / start:worker / queue:migrate
```

典型 `package.json` 脚本约定:

```json
{
  "scripts": {
    "build": "vite build && bun run build:worker && bun run build:migrate",
    "build:worker": "esbuild src/worker/index.ts --bundle --platform=node --format=esm --target=node22 --banner:js=\"import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);\" --outfile=.output/worker/index.mjs",
    "dev:worker": "bun run build:worker && (bun run build:worker -- --watch & node --watch .output/worker/index.mjs)",
    "start:worker": "node .output/worker/index.mjs",
    "queue:migrate": "bun run ./scripts/queue-migrate.ts"
  }
}
```

- 生产环境使用同一容器镜像,Web 启动 `node .output/server/index.mjs`,Worker 启动 `node .output/worker/index.mjs`。
- 独立 `esbuild` 打包让 Worker 不依赖 Web 框架构建器(如 Vite/Nitro),启动更快且产物自包含。

## 队列工厂规范 (`src/modules/queue/index.ts`)

```ts
import {
  createPostgresBackend,
  type PostgresConnectionOptions,
  type Processor,
  Queue,
  Worker,
} from "bullmq";
import { env } from "@/config/env";

export const QUEUE_SCHEMA = "bullmq";
export const WORKER_CONCURRENCY = 1; // 按业务吞吐与 DB 连接池预算设定

export const QUEUE_NAMES = {
  pipeline: "pipeline",
  maintenance: "maintenance",
} as const;

export type QueueName = (typeof QUEUE_NAMES)[keyof typeof QUEUE_NAMES];

function connectionOptions(): PostgresConnectionOptions {
  // 必须使用 config-object 形式,BullMQ 自建池时才会正确应用 schema(search_path)
  return { connectionString: env.DATABASE_URL, schema: QUEUE_SCHEMA };
}

export function createQueue(name: QueueName) {
  return new Queue(name, { connection: connectionOptions() }, createPostgresBackend);
}

export function createWorker<T = unknown>(name: QueueName, processor: Processor<T>) {
  return new Worker(
    name,
    processor,
    { connection: connectionOptions(), concurrency: WORKER_CONCURRENCY },
    createPostgresBackend,
  );
}
```

- **队列名集中管理**:用 `as const` 对象定义 `QUEUE_NAMES`,禁止在业务代码中散落硬编码队列字符串。
- **并发度受连接预算约束**:每个 `Worker` 与 `Queue` 都会占用后端连接;使用 PostgreSQL 后端时,需将 `Web(业务池 + 队列池) + Worker(业务池 + 工作池)` 纳入总 `max_connections` 预算。
- **Redis 后端变体**:若项目使用 Redis 后端,同样经本工厂统一注入 `connection`(配置 `maxRetriesPerRequest: null`),保持上层业务代码调用一致。

## 独立队列迁移(PostgreSQL 后端)

```ts
// scripts/queue-migrate.ts
import { runMigrations } from "bullmq";
import { Pool } from "pg";
import "dotenv/config";

async function main(): Promise<void> {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    console.error("DATABASE_URL is required for queue:migrate");
    process.exit(1);
  }
  const pool = new Pool({ connectionString, max: 1 });
  const client = await pool.connect();
  try {
    await runMigrations(client, "bullmq");
  } finally {
    client.release();
    await pool.end();
  }
}

await main();
```

- 迁移脚本必须幂等、独立执行(`bun run queue:migrate`),部署时在启动 Web 与 Worker 之前运行。

## 任务消费与可靠性模式

### 1. 负载校验与幂等

- 每个任务处理器入口**必须用 Zod `.parse(job.data)` 校验负载**,禁止盲信队列数据。
- 任务执行前检查业务状态是否已变更或过期(例如文档版本已更新),过期任务安全跳过并记录 `warn` 日志,不覆盖较新数据。

### 2. 区分临时错误与永久错误 (`UnrecoverableError`)

- 网络抖动、上游限流、临时超时 → 直接抛出普通错误,交由 BullMQ 按退避策略重试。
- 数据不存在、参数非法、权限永久失效等**重试无意义的错误** → 包装抛出 `new UnrecoverableError(message)`,立即终止重试。
- 在 `worker.on("failed", (job, error) => ...)` 中,**仅在终态执行失败收尾**(通知用户、写失败状态):

```ts
worker.on("failed", (job, error) => {
  logger.error({ jobId: job?.id, name: job?.name, err: error }, "[worker] job failed");
  const isPermanent = error instanceof UnrecoverableError;
  const isExhausted = job ? job.attemptsMade >= (job.opts.attempts ?? 1) : true;
  if (!isPermanent && !isExhausted) return;
  // 在此执行终态清理/落库/推送失败通知
});
```

### 3. 定时调度 (`upsertJobScheduler`)

- 周期性清理、过期扫描、定时发放等维护任务统一归入 `maintenance` 队列,在 Worker 启动时通过 `queue.upsertJobScheduler(schedulerId, schedule, template)` 幂等注册(支持 `{ pattern: "0 3 * * *" }` 或 `{ every: 60_000 }`)。
- 禁止用裸 `setInterval` 替代队列调度(多实例会重复执行、无失败观测与重试)。

### 4. 启动孤儿恢复

- 若任务会维护数据库中的长生命周期状态(如 `status = "running"`),Worker 启动完成调度注册后应执行一次孤儿扫描(如 `recoverOrphanSessions()`),将无活跃 job 对应的遗留 `running` 记录转为 `interrupted` 或重新入队,避免进程崩溃导致状态永久卡死。

## 优雅退出与就绪日志 (`src/worker/index.ts`)

```ts
const shutdown = async (): Promise<void> => {
  logger.info("worker shutting down");
  await Promise.allSettled([
    pipelineWorker.close(),
    maintenanceWorker.close(),
    maintenanceQueue.close(),
  ]);
  process.exit(0);
};

process.on("SIGINT", () => void shutdown());
process.on("SIGTERM", () => void shutdown());

await Promise.all([
  pipelineWorker.waitUntilReady(),
  maintenanceWorker.waitUntilReady(),
]);
logger.info({ queues: Object.values(QUEUE_NAMES) }, "worker ready");
```

- 必须监听 `SIGINT` 和 `SIGTERM`,调用 `worker.close()` 等待当前进行中的 job 优雅收尾后再退出,防止强制杀进程导致数据半写入。
- 启动末尾调用 `waitUntilReady()` 并输出结构化就绪日志(使用 pino,携带 `jobId` / `queueName`)。

## 与前端的结果同步

- 后台任务完成后(成功、失败或进度变更),通过统一实时事件通道(见 `realtime-sse-standards`)推送状态变化到浏览器,避免前端靠高频轮询感知后台结果。

## 校验

- 修改队列名称、负载 schema、任务处理器或调度配置后,运行 `tsc --noEmit`、单元测试与 `build:worker`,验证独立打包产物可正常启动并输出 `worker ready`。
- 新增耗时任务或维护调度时,确认:负载有 Zod 校验、永久错误抛 `UnrecoverableError`、终态失败有收尾与用户反馈、不会超出数据库连接预算。
