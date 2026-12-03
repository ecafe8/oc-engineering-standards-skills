import { resolve } from "node:path";
import { defineConfig, devices } from "@playwright/test";
import "./e2e.config";
import { requireChromium } from "./support/browser";
import { APP_BASE_URL, APP_PORT, requireE2eDatabaseUrl } from "./support/env";

// 项目根目录:假设 e2e 目录直接位于项目根下,否则按实际层级调整
const APP_ROOT = resolve(import.meta.dirname, "..");
const databaseUrl = requireE2eDatabaseUrl();
requireChromium();

export default defineConfig({
  testDir: "./specs",
  globalSetup: "./support/global-setup.ts",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"], ["html", { open: "never", outputFolder: "playwright-report" }]],
  outputDir: "test-results",
  use: {
    baseURL: APP_BASE_URL,
    // CI 有重试,首次重试时采集;本地无重试,失败即保留,否则本地失败拿不到 trace
    trace: process.env.CI ? "on-first-retry" : "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    // 替换为项目的开发启动命令
    command: `<dev-command> --port ${APP_PORT}`,
    cwd: APP_ROOT,
    // 使用不依赖数据库的页面,因为 webServer 先于 globalSetup 启动
    url: `${APP_BASE_URL}/login`,
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      ...process.env,
      DATABASE_URL: databaseUrl,
      PORT: String(APP_PORT),
      APP_URL: APP_BASE_URL,
      // TODO(项目): 把应用的外部依赖(如 LLM)配置指向 stub 或真实服务,
      // 例如 OPENAI_BASE_URL: process.env.E2E_LLM_BASE_URL ?? "<stub-url>"
    },
  },
});
