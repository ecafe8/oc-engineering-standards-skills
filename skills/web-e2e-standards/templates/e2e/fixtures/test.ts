import { type Page, test as base, expect } from "@playwright/test";

const PASSWORD = "e2e-password-123";

/**
 * signedInPage:通过 API 注册一次性账号,浏览器上下文自动带上会话 cookie。
 * 不在每个用例里走 UI 登录。注册接口路径按项目替换。
 */
export const test = base.extend<{ signedInPage: Page }>({
  signedInPage: async ({ page, baseURL }, use) => {
    const email = `e2e-${crypto.randomUUID()}@example.test`;
    const response = await page.request.post(`${baseURL}/api/auth/sign-up/email`, {
      data: { email, password: PASSWORD, name: "E2E" },
    });
    expect(response.ok(), `注册测试账号失败:HTTP ${response.status()}`).toBeTruthy();
    await use(page);
  },
});

export { expect };
