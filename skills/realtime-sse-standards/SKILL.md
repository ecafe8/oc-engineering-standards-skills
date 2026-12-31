---
name: realtime-sse-standards
description: 服务端推送实时事件通道规范(SSE + PostgreSQL LISTEN/NOTIFY):事件表事实源、事务内发布、进程内共享单连接 LISTEN Hub(禁 SSE 占连接池)、准入限流、补发去重与 resync 兜底、fetch 流式客户端与退避重连、分发器合并、反向代理配置与测试避坑。适用于需要把服务端写入、跨标签页状态或后台任务结果实时推送到浏览器的全栈 Web 项目。
---

# 实时事件通道规范(SSE + PostgreSQL LISTEN/NOTIFY)

适用于需要把服务端数据变化、多标签页状态或后台任务结果实时推送到浏览器的 Node + PostgreSQL 全栈 Web 项目。与具体前端框架(TanStack Start / Next.js / Hono)和状态库解耦。

## 核心原则

1. **数据库是事实来源,NOTIFY 只是唤醒信号,SSE 只是传输**:任何一环丢失,客户端都能凭递增游标 `seq` 从数据库补回,或在超出窗口时通过 `resync` 全量对齐。
2. **SSE 严禁占用数据库连接池**:每个 Web 进程只维护 **1 条** 独立 `pg.Client` 执行 `LISTEN`,在进程内按用户扇出。长连接数量必须与数据库连接数解耦。
3. **单向、轻量、至少一次**:只做服务端 → 客户端推送(客户端写操作仍走 HTTP / Server Function);事件只传小型提示(如 `scope`、`entityId`),不传全量业务数据;客户端按幂等处理。
4. **上限先行**:每条流、每个用户、每个进程、单事件体积与速率都必须有显式上限及超限降级行为,防止推送风暴拖垮服务或浏览器。

## 总体架构

```
业务写入方(Web / Worker)
  └─ emitRealtimeEvent(tx | db, userId, event)
        ├─ INSERT realtime_event (seq 自增, user_id, scope_id, type, payload)
        └─ SELECT pg_notify('realtime_events', seq)     ← 与 INSERT 同执行器
                    │ (事务提交后投递)
                    ▼
Web 进程 RealtimeHub (每进程 1 条独立 LISTEN 连接,不走连接池)
  ├─ 收到通知 → drain: 读取 seq > cursor - LOOKBACK,去重后按 userId 扇出
  └─ 定时兜底 drain (如 5s),防止通知丢失
                    │
                    ▼
GET /api/events (用户级单流 SSE,承载该用户全部业务域事件)
  └─ EventStreamSink: 补发缓冲 → seq 去重写出 → 心跳 → 出站队列上限
                    │
                    ▼
浏览器 SSE 客户端 (fetch 流式读取,非 EventSource)
  └─ 分发器 (过滤、窗口合并、本地总线、同步指示器、toast 去重)
```

## 数据模型

核心事件表 `realtime_event`:

| 列 | 类型 | 说明 |
|---|---|---|
| `seq` | `bigserial` PK | 全局递增游标,直接作为 SSE `id:` 字段 |
| `user_id` | `text` NOT NULL | 接收者(按用户隔离) |
| `scope_id` | `text` NULL | 可选业务域标识(如 `workspace_id` / `project_id`),用于前端过滤 |
| `type` | `text` NOT NULL | 事件类型(如 `data.invalidate`) |
| `payload` | `jsonb` NOT NULL | 事件载荷,严格 ≤ 1 KB |
| `created_at` | `timestamptz` NOT NULL | 保留期清理依据 |

- **必建索引**:`(user_id, seq)` 用于断线补发;`created_at` 用于定时保留清理(默认保留 2 天)。
- **为什么必须落表**:`NOTIFY` 不持久、不可补发且有 8000 字节硬上限;落表后断线、进程重启、通知丢失均可恢复。

## 服务端规范

### 1. 事件目录(前后端单一来源)

- 所有事件类型使用 Zod `discriminatedUnion` 定义在共享模块(如 `packages/realtime/src/events.ts`),**服务端写入与浏览器解析共用同一份 schema**。
- 浏览器侧使用 `.safeParse()` 校验,静默忽略未知类型以兼容滚动发布。
- 字段只放小型标识与提示,在 schema 中写明字符串长度与数值边界。
- `resync` 为服务端控制事件,**不落库**。

### 2. 发布事件(事务语义与失败原则)

```ts
// 强一致场景:在业务事务内发布,回滚则无事件
await db.transaction(async (tx) => {
  await tx.update(items).set({ ... }).where(...);
  await emitRealtimeEvent(tx, userId, { type: "data.invalidate", scope: "items" });
});
```

- `emitRealtimeEvent` 写入前校验 schema 与 JSON 字节上限(默认 1 KB),**超限直接抛错**(开发期尽早暴露,禁止运行期静默截断)。
- `INSERT` 与 `pg_notify` 必须使用**同一数据库执行器**(`tx` 或 `db`):若为事务,通知仅在事务提交后投递。
- 若业务采用"先落库、事务外尽力而为发布"的封装,发布失败**只记服务端日志,不向用户报错**(数据已落库,客户端下次补发或刷新会对齐)。

### 3. 进程内共享 LISTEN Hub

- 每 Web 进程只建 **1 条** 独立 `pg.Client` 执行 `LISTEN`,绝不从业务 `pg.Pool` 借连接。
- **启动游标顺序不可颠倒**:**先查当前 `max(seq)` 初始化游标,再执行 `LISTEN`**。确保 LISTEN 之后的事件必触发 drain,之前的由回看窗口覆盖。
- **回看窗口(`LOOKBACK`,如 50)**:因并发事务的 `seq` 分配顺序与提交顺序可能不一致,每次 drain 查询 `seq > cursor - LOOKBACK`,配合有界已发送 `seq` 集合去重。
- **定时兜底 drain**(如 5 秒一次):防止偶发通知丢失。
- **监听断线处理**:LISTEN 连接断开时,立即关闭当前所有活跃流迫使客户端重连(并在恢复 LISTEN 后提供服务),禁止静默假活。

### 4. 准入控制与 HTTP 状态语义

建立连接前依次校验三层限制:
1. 未登录 → `401 Unauthorized`(客户端静默进入 `idle`,不重连)。
2. LISTEN 未就绪或事件表未迁移 → `503 Service Unavailable`(客户端退避重连)。
3. 超过以下任一阈值 → `429 Too Many Requests`(附人类可读 `message`,客户端进入 `paused` 并展示提示):
   - 每用户连接频率(默认 10 次/分钟,防重连风暴)
   - 每用户并发流数(默认 5,防多标签页耗尽资源)
   - 每进程并发流数(默认 200,进程级总保护)

### 5. 单流出口 (`EventStreamSink`)

- **补发期间缓冲**:连接建立后先按 `Last-Event-ID`(优先)或 `?after=seq` 分批补发历史;补发期间到达的实时事件先入临时缓冲,补发结束后再按 `seq` 去重写出,防止乱序与重复。
- **超出补发窗口**:若缺失事件超过上限(默认 1000 条或 24 小时),直接下发 `resync` 控制事件。
- **背压保护**:单流出站队列满(默认 200 条)时,发送 `resync` 并主动关闭该流,禁止无限缓冲慢客户端。
- **定时心跳**:每 20 秒写出 SSE 注释行 `: hb\n\n`,防止代理断开空闲连接。
- **全路径释放**:`request.signal` 中止、流被 cancel、写入抛错时均必须调用幂等 `release()`,释放准入计数与 Hub 订阅,杜绝计数泄漏。

### 6. SSE HTTP 路由头

```
Content-Type: text/event-stream; charset=utf-8
Cache-Control: no-cache, no-transform
Connection: keep-alive
X-Accel-Buffering: no
```

## 客户端规范

### 1. 用 `fetch` 流式读取,不用 `EventSource`

`EventSource` 无法读取 HTTP 状态码,无法区分 `401`(停连)、`429`(暂停提示)、`503`(退避重连),且难以自定义请求头。统一使用 `fetch` + `ReadableStream` 自行解析 SSE 块:

- **必避陷阱**:禁止把 `window.fetch` 直接赋给对象属性后以 `this.fetch(...)` 方式调用,浏览器会抛 `Illegal invocation`。包装为 `(input, init) => globalThis.fetch(input, init)`。
- 每次重连携带 `Last-Event-ID` 续传游标。
- **首次连接空窗补齐**:首次建立连接(无 `Last-Event-ID`)后,客户端主动触发一次全量 `resync`,补齐页面加载与 SSE 建连之间可能错过的变更。
- **状态机与退避**:维护 `idle / connecting / reconnecting / open / paused` 五态;异常断线采用带抖动指数退避(1s → 30s),连续失败达阈值(默认 5 次)后转入 `paused` 并提供手动重试;服务端正常关流不计为连续失败。

### 2. 分发器与本地总线

- **纯逻辑可测**:分发器通过参数注入依赖(刷新回调、总线、toast、状态更新),不直接耦合组件。
- **窗口合并**:同一时间窗口(如 300ms)内收到的多个同 scope `data.invalidate` 合并为一次数据刷新。
- **本地总线解耦**:需要精细响应的组件(如富文本编辑器处理远端更新或冲突)订阅本地事件总线,由组件自行决定静默重载或弹出冲突提示。
- **防闪烁与去重**:同步指示器延迟 300ms 后显示、结束后保持 800ms 避免闪烁;同 `key` 通知 10 秒内去重;同时可见 toast ≤ 3 条。

## 默认上限与连接池预算

| 项 | 建议默认值 | 超限行为 |
|---|---|---|
| 每进程 LISTEN 连接 | 1 | — |
| 每用户并发流 | 5 | 429 |
| 每进程并发流 | 200 | 429 |
| 每用户连接频率 | 10 次/分钟 | 429 + 退避 |
| 单事件 payload | 1 KB | 写入时抛错 |
| 同 scope 合并窗口 | 300–500 ms | 合并为一次 |
| 每用户发送速率 | 10 条/秒 | 合并为 `scope: "all"` |
| 单流出站队列 | 200 条 | 发 `resync` 并关流 |
| 心跳间隔 | 20 秒 | — |
| 补发窗口 | 1000 条或 24 小时 | 发 `resync` |
| 事件保留期 | 2 天 | 定时维护任务清理 |

**数据库连接预算公式**:
`总 PG 连接 ≈ Web(业务池 + 队列池 + 1 条 LISTEN) + Worker(业务池 + 工作池 + LISTEN) + 迁移余量`
调整池大小前对照数据库 `max_connections` 核对。

## 部署与测试要点

- **反向代理(Nginx 等)**:对 SSE 路径显式关闭缓冲(`proxy_buffering off; proxy_http_version 1.1;`),`proxy_read_timeout` 设为心跳间隔的数倍(如 ≥ 180s)。
- **单元测试**:覆盖 schema 校验、超字节拒写、INSERT/NOTIFY 同执行器、补发缓冲与去重、队列溢出转 `resync`、SSE 块解析与 401/429/退避状态机。**额外测试一次不注入 mock `fetch` 的默认路径**,防止浏览器 `Illegal invocation`。
- **E2E 测试(Playwright)**:
  - **禁止使用 `waitForLoadState("networkidle")`**:SSE 长连接会导致网络永不空闲。
  - **模拟断线重连**:不要对 SSE 使用 `route.continue()`(会等待响应结束而卡死),用 `route.abort()` 测失败、用 `route.fulfill()` 返回有限 SSE 文本。
  - **双标签页验证**:`context.newPage()` 打开两页,A 页写入后在 B 页断言可见结果。

## 新增事件检查清单

- [ ] 设计阶段写明:事件类型、触发点、接收方与客户端映射
- [ ] 在共享事件目录新增 Zod schema,载荷保持小型(≤ 1 KB)
- [ ] 在写入点发布事件(强一致放事务内)
- [ ] 在客户端分发器或本地总线接入处理
- [ ] 核对未新增占用连接池的长连接
- [ ] 补充单元测试与双标签页 e2e 验证
