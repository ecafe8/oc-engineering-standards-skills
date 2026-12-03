import { existsSync } from "node:fs";
import { chromium } from "@playwright/test";

/**
 * 检查 Chromium 是否已安装,缺失则报错并打印安装命令。
 * 在 playwright.config 加载时调用,避免用例启动后才发现浏览器缺失。
 */
export function requireChromium(): void {
  const executable = chromium.executablePath();
  if (!existsSync(executable)) {
    throw new Error(
      `未找到 Chromium 浏览器(${executable})。请先运行: npx playwright install chromium(或 bunx playwright install chromium)`,
    );
  }
}
