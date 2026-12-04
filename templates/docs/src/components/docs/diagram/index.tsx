interface DiagramProps {
  /** MDX 内 import 的 SVG 资产 URL（house style 白底画布）。 */
  src: string;
  alt: string;
  caption?: string;
}

/**
 * 流程图容器：SVG 按 house style 自带白底画布，容器恒白底
 * （docs.css .docs-diagram），暗色主题下保持图纸观感一致。
 */
export function Diagram({ src, alt, caption }: DiagramProps) {
  return (
    <figure className="docs-diagram">
      <img src={src} alt={alt} loading="lazy" />
      {caption ? <figcaption>{caption}</figcaption> : null}
    </figure>
  );
}
