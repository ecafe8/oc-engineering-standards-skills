# 二进制文件与 git 规则

## 背景

仓库根目录的 `.gitattributes` 对所有文件设置了 `* text eol=lf`。如果图片被当作文本处理，会发生换行符转换，图片会损坏。仓库已为常见图片格式声明 `binary`，但其他项目可能缺失，因此每次提交前都要检查。

## 规则

1. **图片只通过 shell 生成或复制**：`cwebp`、`magick`、`cp`、bun 脚本。**禁止使用 write 或 edit 工具写入图片**，这两个工具按文本写入，会直接损坏二进制。
2. **检查 `.gitattributes`**：profile `git.gitattributesRequired` 中的每个模式都必须有 `binary` 声明。

   ```bash
   grep -nE '^\*\.(webp|png|jpe?g|gif)[[:space:]]+binary' .gitattributes
   ```

   缺失时，补充对应规则，并明确告知用户这是仓库级改动，需确认后再保留。
3. **检查属性**：对每个待提交的图片执行 `git check-attr binary -- <文件>`，应输出 `binary: set`。
4. **检查格式**：`file <文件>` 应显示 WebP、PNG 或 JPEG。文件为空或只有几十字节时视为损坏。
5. **暂存具体文件**：使用 `git add -- <具体文件>`，不使用 `git add .` 或 `git add -A`。
6. **确认暂存结果**：`git diff --cached --stat` 中图片应显示为 `Bin <旧大小> -> <新大小> bytes`，不应显示为文本行数变化。
7. **不查看二进制 diff**：不对图片使用 `git diff` 查看内容，不使用 `git add -p`。
8. **是否提交由用户决定**：skill 只负责检查，除非用户明确要求，否则不执行 `git commit`。

## SVG 与 MDX

- SVG 和 MDX 是文本文件，遵循 `* text eol=lf`，不需要 `binary`。
- 不要为了让 SVG 通过检查而将其标记为 `binary`，这会丢失文本 diff 能力。
