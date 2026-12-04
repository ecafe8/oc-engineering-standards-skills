# MDX 写法与可用组件

正文使用 MDX，元素通过文档站的 MDX 组件映射为站内组件（映射文件的位置以目标站点代码为准，例如 `src/components/docs/mdx-components`）。只使用下表中的写法；需要新组件时先与用户确认，再修改映射。

## 标题

- 正文从一级标题 `#` 开始，内容与 frontmatter 的 `title` 一致。
- 二级、三级标题用于目录（TOC）。避免超过三级。

## 链接

- 站内链接：`[文本](/docs/<slug>)`，不写语言前缀，映射会自动补上。
- 锚点：`[文本](#章节)`。
- 外部链接：直接写完整 `https://` 地址，自动在新标签页打开。

## 图片

```markdown
![用户菜单](/images/quick-start/user-menu.webp)
*图 1：用户菜单——切换职能角色、IM 系统设置、帐号设置、登出。*
```

- 路径为根相对路径 `/images/<slug>/<name>.webp`。
- 图注紧跟图片下一行，使用斜体，编号与文中提及保持一致。
- 图片统一为 webp，见 `references/screenshots/binary-git.md`。

## 流程图

```mdx
<Diagram src="/images/diagrams/quick-start-delivery-flow.svg" caption="交付主线：筛选达人 → AI 审核 → 发起邀约" />
```

- 独立成段，使用自闭合标签。
- `src` 指向 profile `assets.diagrams` 下的 SVG 文件。
- `caption` 是图注，同时作为替代文本。点击可放大查看。

## 提示块

```markdown
> 请在正式环境操作；测试环境仅用于测试。
```

引用块 `>` 会渲染为提示框，用于注意事项、警告或补充说明。

## 表格、列表、代码

- 表格使用标准 GFM 语法，渲染为站内表格组件。
- 有序列表用于操作步骤，无序列表用于并列要点。
- 代码块写明语言，如 ```` ```json ````，由 Shiki 高亮，并带复制按钮。

## 不要使用

- 未在映射中注册的自定义组件。
- 原生 `<img>`、`<a>` 标签（使用 Markdown 语法，才能获得站内路由与图片路径处理）。
- 内联 SVG XML（使用 `<Diagram>` 引用独立文件）。
