export const APP_PORT = 3100;
export const APP_BASE_URL = `http://localhost:${APP_PORT}`;

const E2E_DATABASE_NAME_PATTERN = /^[a-z0-9_]+_e2e$/;

/**
 * 读取专用 e2e 测试库地址。库名必须是 `*_e2e`,
 * 防止 globalSetup 中的 DROP DATABASE 误伤开发库或生产库。
 */
export function requireE2eDatabaseUrl(): string {
  const url = process.env.E2E_DATABASE_URL?.trim();
  if (!url) {
    throw new Error("缺少 e2e 测试库配置:请在 e2e/e2e.local.jsonc 中设置 databaseUrl,库名以 _e2e 结尾");
  }
  const name = e2eDatabaseName(url);
  if (!E2E_DATABASE_NAME_PATTERN.test(name)) {
    throw new Error(`e2e 测试库名必须匹配 ${E2E_DATABASE_NAME_PATTERN},当前为 "${name}"`);
  }
  return url;
}

export function e2eDatabaseName(url: string): string {
  return decodeURIComponent(new URL(url).pathname.replace(/^\//, ""));
}
