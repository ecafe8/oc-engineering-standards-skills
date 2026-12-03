import { expect, test } from "../../fixtures/test";

test("已登录用户可以访问首页", async ({ signedInPage }) => {
  await signedInPage.goto("/");
  await expect(signedInPage.getByRole("main")).toBeVisible();
});
