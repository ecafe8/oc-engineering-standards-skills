import { execFileSync } from "node:child_process";
import "../e2e.config";
import { e2eDatabaseName, requireE2eDatabaseUrl } from "./env";

/**
 * 每次运行前重建测试库。依赖 psql 命令行工具。
 * 需要 PostgreSQL 13+(WITH (FORCE)),连接角色需有 CREATEDB 权限并能访问 postgres 维护库。
 * 迁移与种子命令需按项目替换。
 */
export default async function globalSetup(): Promise<void> {
  const databaseUrl = requireE2eDatabaseUrl();
  const name = e2eDatabaseName(databaseUrl);

  const adminUrl = new URL(databaseUrl);
  adminUrl.pathname = "/postgres";

  psql(adminUrl.toString(), `DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
  psql(adminUrl.toString(), `CREATE DATABASE "${name}"`);

  // 替换为项目的迁移命令:第一个参数是可执行文件,其余是参数,
  // 例如 execFileSync("bun", ["run", "db:migrate"], { ... })。
  execFileSync("<migrate-bin>", ["<migrate-arg>"], {
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL: databaseUrl },
  });

  // 如需种子数据,在此执行项目的种子命令(同样传入 DATABASE_URL)。
}

function psql(url: string, sql: string): void {
  execFileSync("psql", [url, "-v", "ON_ERROR_STOP=1", "-c", sql], { stdio: "inherit" });
}
