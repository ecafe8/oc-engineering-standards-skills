# 截图采集流程

截图通过 chrome-devtools MCP 完成，对象是 profile `app.devUrl` 指向的真实运行应用。所有步骤均以环境中实际可用的工具为准（如 `list_pages`、`navigate_page`、`take_snapshot`、`take_screenshot`、`click`）。

## 1. 前置检查

1. 读取 profile 的 `app.devUrl`、`app.loginUrl`、`capture.viewport`。
2. 用 `navigate_page` 打开 `app.devUrl`。
3. 打不开时，提示用户启动 `commands.devProduct`，并说明它依赖后端服务。不要自行启动长期运行的进程。

## 2. 登录

1. 若进入登录页，读取 `<repo>/help-docs-profile.secrets.yaml` 中的账号并填写提交。
2. 出现验证码、二次验证或 SSO 跳转失败时，暂停操作，请用户在打开的浏览器中手动完成登录，并在确认后继续。
3. 账号密码不得出现在任何输出、清单或报告中。
4. 若 `help-docs-profile.secrets.yaml` 不存在，停止截图步骤，标记为"待补"，并询问用户。

## 3. 逐张采集

对照 `captures` 清单（格式见 `captures-schema.md`）逐张执行：

1. `navigate_page` 到目标路由。
2. `take_snapshot` 确认页面状态，并获取元素 uid。
3. 按清单执行操作（如点击菜单）。**每次操作后重新 `take_snapshot`**，因为 uid 会变化。
4. 尽量使用 `take_screenshot` 截取元素，而不是整页，以减少脱敏工作量。
5. 保存为 PNG 到临时目录（profile `capture.tmpDir` 或系统临时目录）。

采集前确认视口与 `capture.viewport` 一致，保证同一页面多次截图的尺寸一致。

## 4. 脱敏

- 逐张查看截图，检查是否包含：达人邮箱、手机号、真实昵称或头像、金额、订单号、内部链接。
- 优先切换到测试数据重拍。无法切换时，对敏感区域填充实色矩形。
- 打码需要图像工具。检测 `magick` 或 bun 的 `sharp` 是否可用，都不可用时，告知用户手工处理。**不得交付未脱敏的图片。**

## 5. 转换为 webp

按可用工具选择一种。**目标宽度必须先算**：`TARGET = min(capture.maxWidth, PNG 物理宽度 ÷ devicePixelRatio)` 向下取整——截图物理像素 = CSS 像素 × DPR，先折算回 CSS 尺寸再限宽，显示时才与真实 UI 等大。`devicePixelRatio` 在采集时用 `evaluate_script` 读取（常见 1 或 2）。

```bash
# 方案一：cwebp（-resize 会把小于目标的图放大，禁止直接拿 maxWidth 当目标）
cwebp -q 85 -resize "$TARGET" 0 in.png -o out.webp

# 方案二：ImageMagick（-resize 默认同样会放大）
magick in.png -resize "${TARGET}x" -quality 85 out.webp
```

- 只缩不放：TARGET 恒 ≤ PNG 物理宽度；元素截图折算后小于 maxWidth 时保持折算尺寸，不得拉大到 maxWidth。
- 输出到 profile `assets.images` 下的 `<slug>/` 目录。
- 文件名小写、短横线分隔，与步骤或功能对应，如 `user-menu.webp`、`step1.webp`，与现有图片保持一致。
- 转换完成后，按 `binary-git.md` 检查文件格式。

## 6. 验收

1. `file <out>.webp` 显示为 WebP。
2. 用 read 工具打开图片人工核对：内容正确、无隐私、无弹窗遮挡、与正文描述一致。
3. 更新 captures 清单中对应条目的 `status`。
4. 不合格的图片重拍，不要通过修改正文掩盖问题。
