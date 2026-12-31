---
name: tanstack-start-standards
description: TanStack Start + Vite/Nitro(Node)全栈项目结构规范:默认 src/routes 文件路由、routes/api HTTP handler、modules/<domain>(createServerFn + services)、薄路由与 components/<feature>、better-auth 守卫、Zod env 与 AppError 统一错误边界、Jotai 状态与 Vitest 测试。适用于开发、重构、评审 Node/Nitro 自托管的 TanStack Start 全栈应用(Cloudflare Workers + src/app 边缘应用见 tanstack-cloudflare-standards)。
---

# TanStack Start 全栈项目结构规范(Vite / Nitro)

编辑前先确认仓库使用 **TanStack Start + Vite/Nitro(Node 服务端)**,而非 Next.js 或 Cloudflare Workers(Cloudflare Workers + `src/app` 风格见 `tanstack-cloudflare-standards`)。同时应用 `typescript-standards`(TypeScript 通用编码规范)与 `react-frontend-standards`(React 前端编码规范)。

## 核心原则

- **薄路由、厚模块**:`src/routes/` 只负责路由声明、鉴权守卫、`loader`、`validateSearch` 与页面外壳;业务逻辑与服务端读写归入 `src/modules/<domain>/`,复杂 UI 归入 `src/components/<feature>/`。
- **单向数据流**:`Route / Server Function → Zod .parse() → Service → DB → 统一响应 / 类型化返回`。
- **服务端边界严格隔离**:数据库连接、加密密钥、环境变量与 `services/` 仅在服务端运行,禁止泄露到客户端 bundle。
- **命名一致**:文件与目录统一 `kebab-case`,复杂组件使用 `kebab-case/index.tsx`;路由文件遵循 TanStack Router 平铺命名例外。
- **不静默失败**:所有输入校验使用 `.parse()`(非静默吞错),所有业务错误抛 `AppError` 子类,所有异步 UI 显式处理 loading / 成功 / 失败三态。

## 目录结构

```
src/
├── routes/                       # 文件路由(TanStack Router 默认目录)
│   ├── __root.tsx                # 根文档壳:html/head/body、全局 Providers、Toaster
│   ├── index.tsx                 # 首页
│   ├── login.tsx                 # 公开认证页
│   ├── healthz.ts                # 健康检查路由
│   ├── admin/                    # 管理端路由组(平铺文件)
│   │   ├── providers.tsx
│   │   └── settings.tsx
│   ├── projects/                 # 业务路由
│   │   ├── index.tsx             # /projects
│   │   └── $projectId/
│   │       └── workbench.tsx     # /projects/$projectId/workbench
│   └── api/                      # 原生 HTTP Handler(SSE/流式/Webhook/外部 API)
│       ├── auth/
│       │   └── $.ts              # better-auth catch-all
│       ├── events.ts             # SSE 长连接
│       └── models.ts             # REST JSON 接口
│
├── modules/                      # 业务域模块(全栈核心)
│   └── <domain>/
│       ├── functions.ts          # createServerFn 薄层(鉴权 + Zod 校验 + 调 Service)
│       ├── services/             # 业务规则 + DB 读写(可单测,mock db)
│       │   ├── index.ts
│       │   └── *.test.ts
│       ├── const/                # 领域常量(as const)
│       └── types/                # 领域类型(可选)
│
├── components/                   # 前端组件(按功能域组织,不塞进 routes/)
│   ├── app-header/
│   │   └── index.tsx
│   ├── confirm-dialog/
│   │   └── index.tsx
│   └── <feature>/                # 复杂页面/工作台的功能组件目录
│       ├── index.tsx
│       └── toolbar/
│           └── index.tsx
│
├── stores/                       # 纯客户端全局状态(Jotai atoms)
│   └── ui-store.ts
│
├── lib/                          # 基础设施封装(三方库实例与协议)
│   ├── auth/
│   │   ├── index.ts              # better-auth 实例
│   │   ├── auth-client.ts        # 浏览器端 auth client
│   │   └── session.ts            # getSession / requireUser / requireAdmin
│   ├── db/                       # 数据库客户端(或重导出共享 @repo/db)
│   ├── crypto/                   # 密钥加解密
│   └── logger/                   # pino 结构化日志
│
├── config/
│   └── env/
│       └── index.ts              # Zod fail-fast 环境变量唯一入口
│
├── errors/
│   └── index.ts                  # ErrorCodes(as const) + AppError 子类体系
│
├── utils/                        # 无副作用纯工具函数(不依赖 lib/modules)
├── worker/                       # 可选:独立后台任务进程入口(见 bullmq-worker-standards)
├── router.tsx                    # TanStack Router 实例工厂
├── routeTree.gen.ts              # 自动生成的路由树(禁止手改)
└── styles.css                    # 全局样式与 Tailwind 入口
```

## 路由规范

### 根路由 (`__root.tsx`)

```tsx
// src/routes/__root.tsx
import { createRootRoute, HeadContent, Scripts } from "@tanstack/react-router";
import appCss from "@/styles.css?url";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "My App" },
    ],
    links: [{ rel: "stylesheet", href: appCss }],
  }),
  shellComponent: RootDocument,
});

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body className="font-sans antialiased">
        {children}
        {/* 全局通知容器(如 Toaster)在此挂载一次 */}
        <Scripts />
      </body>
    </html>
  );
}
```

- `__root.tsx` 只负责文档壳、全局样式、全局 Providers 与通知容器(如 `Toaster`),不承载具体业务页面逻辑。
- 如需全局前置检查(如首次安装引导 `/setup`),可在 `__root.tsx` 的 `beforeLoad` 中显式放行公开路由前缀后再重定向。

### 路由文件命名例外与 `-` 前缀

- **路由文件必须保持与 URL 一致的平铺文件名**,例如 `projects/$projectId/workbench.tsx` 对应 `/projects/$projectId/workbench`。不要为了「目录 + index」把路由文件改为 `workbench/index.tsx`,否则路径会变为带尾斜杠的 `/workbench/`。
- TanStack Router 默认把 `src/routes/` 下所有 `.ts/.tsx` 视为路由文件。若确需在路由目录放置非路由辅助文件,必须加 `-` 前缀(默认 `routeFileIgnorePrefix: "-"`),但**更推荐**将组件放入 `src/components/<feature>/`、将服务端函数放入 `src/modules/<domain>/functions.ts`,保持 `src/routes/` 干净。

### URL 驱动的搜索参数 (`validateSearch`)

将可分享、可回退的易失界面状态(当前 tab、选中项 ID、筛选条件)放入 URL,使用 Zod 校验:

```tsx
// src/routes/projects/$projectId/workbench.tsx
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import WorkbenchView from "@/components/workbench";

const searchSchema = z.object({
  tab: z.enum(["overview", "editor", "settings"]).optional().default("overview"),
  itemId: z.string().optional(),
});

export const Route = createFileRoute("/projects/$projectId/workbench")({
  validateSearch: (search) => searchSchema.parse(search),
  beforeLoad: async () => {
    await requireUser();
  },
  component: WorkbenchPage,
});

function WorkbenchPage() {
  const { projectId } = Route.useParams();
  const { tab, itemId } = Route.useSearch();
  return <WorkbenchView projectId={projectId} tab={tab} itemId={itemId} />;
}
```

## 服务端分层:Server Functions vs API Routes

### 分工原则

| 场景 | 推荐入口 | 原因 |
|---|---|---|
| 常规页面加载、表单提交、站内 CRUD | `modules/<domain>/functions.ts` (`createServerFn`) | 端到端类型安全、自动序列化、可跨多个路由复用 |
| SSE 长连接、AI 流式输出、文件上传/下载、Webhook、第三方回调、外部 REST 契约 | `routes/api/*` (`createFileRoute` + `server.handlers`) | 需要原生 `Request` / `Response`、自定义 Header、状态码或流式响应体 |

### Server Functions (`modules/<domain>/functions.ts`)

保持薄层:只做 **鉴权 → Zod `.parse()` 校验 → 调用 `services/` → 必要时发布实时事件**,不直接堆积复杂业务规则:

```ts
// src/modules/project/functions.ts
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import { createProject, listUserProjects } from "@/modules/project/services";

const createProjectInput = z.object({
  name: z.string().trim().min(1).max(100),
});

export const listProjectsFn = createServerFn({ method: "GET" }).handler(async () => {
  const { userId } = await requireUser();
  return listUserProjects(userId);
});

export const createProjectFn = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => createProjectInput.parse(data))
  .handler(async ({ data }) => {
    const { userId } = await requireUser();
    return createProject(userId, data);
  });
```

### API Routes (`routes/api/*`) 与统一响应格式

所有 JSON API 路由统一返回 `{ code, message, data }`:
- 成功:`code: "SUCCESS"`,HTTP 200/201。
- 失败:具体业务错误码 + 人类可读 `message` + 对应 HTTP 状态码。

```ts
// src/routes/api/models.ts
import { createFileRoute } from "@tanstack/react-router";
import { auth } from "@/lib/auth";
import { listAvailableModels } from "@/modules/ai/services";

export const Route = createFileRoute("/api/models")({
  server: {
    handlers: {
      GET: async ({ request }: { request: Request }) => {
        const session = await auth.api.getSession({ headers: request.headers });
        if (!session) {
          return Response.json(
            { code: "UNAUTHORIZED", message: "未登录", data: null },
            { status: 401 },
          );
        }
        const models = await listAvailableModels(session.user.id);
        return Response.json({ code: "SUCCESS", message: "", data: models });
      },
    },
  },
});
```

## 认证守卫 (`lib/auth/session.ts`)

使用 `better-auth`(Session Cookie)作为默认方案,通过统一服务端守卫获取 `userId`,**禁止**信任前端传入的 `ownerId` / `userId`:

```ts
// src/lib/auth/session.ts
import { redirect } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start/server";
import { ForbiddenError } from "@/errors";
import { auth } from "@/lib/auth";

export interface RequiredUser {
  readonly userId: string;
  readonly email: string;
  readonly name: string;
  readonly role: string;
}

export const requireUser = createServerFn({ method: "GET" }).handler(
  async (): Promise<RequiredUser> => {
    const session = await auth.api.getSession({ headers: getRequestHeaders() });
    if (!session) {
      throw redirect({ to: "/login" });
    }
    return {
      userId: session.user.id,
      email: session.user.email,
      name: session.user.name,
      role: (session.user as { role?: string }).role ?? "user",
    };
  },
);

export const requireAdmin = createServerFn({ method: "GET" }).handler(
  async (): Promise<RequiredUser> => {
    const user = await requireUser();
    if (user.role !== "admin") {
      throw new ForbiddenError("需要管理员权限");
    }
    return user;
  },
);
```

- 路由 `beforeLoad` 仅用于未登录跳转与页面准入;**每个写操作 Server Function 与 API Handler 内部都必须再次校验会话与资源归属权**。

## 错误处理与环境变量

### 三层错误边界 (`src/errors/index.ts`)

- 错误码使用 `as const` 对象(非 TypeScript `enum`),配合 `AppError` 基类与语义子类(`ValidationError` 400、`UnauthorizedError` 401、`ForbiddenError` 403、`NotFoundError` 404、`ConflictError` 409)。
- API 边界统一归类:
  1. `AppError` → 返回其 `code`、`message`、`statusCode`。
  2. `ZodError` → 返回 422 与 `[{ path, message }]` 字段明细。
  3. 未知错误 → 记录结构化日志(携带 `requestId`)并返回 500 `INTERNAL_ERROR`,不向客户端泄漏堆栈。

### Fail-Fast 环境变量 (`src/config/env/index.ts`)

- 所有环境变量经 Zod schema 在启动时集中校验并导出强类型 `env` 对象;缺失或非法时打印字段名与原因(不打印密钥值)并立即 `process.exit(1)`。
- **业务代码与模块一律从 `@/config/env` 导入 `env`,禁止直接读取 `process.env`**。

## 组件与状态分工

### 组件组织

- 复杂组件采用 `kebab-case/index.tsx`,组件名 `PascalCase`,便于在同一目录下就近放置子组件、局部 hooks 与单测。
- 页面级/工作台级组件按功能域放入 `src/components/<feature>/`,而非塞进 `src/routes/`。
- 在包含共享 UI 包的 Monorepo 中优先从仓库既定的共享 UI 包导入基础控件(如 `@repo/share-ui/...` 或 `@workspace/ui/...`);独立单仓沿用 `@/components/ui/...`,不自造不存在的跨包别名。

### 状态三分工

1. **服务端数据**:路由 `loader`、`createServerFn` 或 React Query 管理;不把服务端实体列表长期复制到 Jotai。
2. **可分享/可回退 UI 状态**:通过路由 `validateSearch` 放入 URL。
3. **纯客户端交互状态**:放入 `src/stores/`(Jotai),atom 以 `Atom` 结尾(如 `sidebarOpenAtom`)。

## Vite / Nitro 配置与运行时边界

```ts
// vite.config.ts
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";
import { defineConfig } from "vite";

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
  },
  plugins: [
    tanstackStart(),
    nitro({ preset: "node-server" }),
    tailwindcss(),
    viteReact(),
  ],
});
```

- 保持插件顺序与既定 Nitro preset(`node-server`),无明确迁移需求时不要改动构建目标。
- 生产构建产物为 `.output/server/index.mjs`,通过 `node .output/server/index.mjs` 运行。
- 客户端组件禁止直接导入 `src/lib/db`、`src/lib/crypto`、`src/config/env` 或 `src/modules/*/services/*`;跨端共享的类型/Zod schema 放在纯类型模块或独立共享包中。

## 命名、导入与测试

- **路径别名**:应用内用 `@/`(对应 `src/`),Monorepo 跨包用仓库既定前缀(如 `@repo/*`),避免深层相对路径。
- **测试(Vitest)**:测试文件与源码同目录就近放置:
  - 单元测试:`*.test.ts`(Service 层单测 mock db,验证业务规则与错误分支)。
  - 集成测试:`*.integration.test.ts`(验证 Server Function / API Handler 鉴权、校验与响应结构)。

## 校验

- 修改路由文件、search schema、Server Functions、`routes/api/*` 或 `vite.config.ts` 后,运行类型检查(`tsc --noEmit`)、lint 与生产构建(`vite build`),确保 `routeTree.gen.ts` 与客户端/服务端边界无误。
- 涉及鉴权、未登录重定向、权限隔离、错误边界变更时,逐一验证未登录、无权限、参数非法与正常路径。
