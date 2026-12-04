interface FigureProps {
  /** MDX 内 import 的图片资产 URL（Vite 管线输出，兼容子路径部署）。 */
  src: string;
  alt: string;
  caption?: string;
}

/**
 * 截图容器：img + 可选图注。图片走 `src/assets/docs/<slug>/` import，
 * 不用 public/（postbuild 只镜像 assets/，子路径部署会断链）。
 * 排版在 styles/docs.css（.docs-figure），组件类只用 token。
 */
export function Figure({ src, alt, caption }: FigureProps) {
  return (
    <figure className="docs-figure">
      <img src={src} alt={alt} loading="lazy" />
      {caption ? <figcaption>{caption}</figcaption> : null}
    </figure>
  );
}
