import { RotateCcw, X, ZoomIn, ZoomOut } from "lucide-react";
import type { MouseEvent, PointerEvent, ReactNode, SyntheticEvent } from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

interface DiagramProps {
  /** MDX 内 import 的 SVG 资产 URL（house style 白底画布）。 */
  src: string;
  alt: string;
  caption?: string;
}

/**
 * 流程图容器：SVG 按 house style 自带白底画布，容器恒白底
 * （docs.css .docs-diagram），暗色主题下保持图纸观感一致。
 * 点击图片打开放大查看器（滚轮缩放 / 拖拽平移 / 双击切换）。
 */
export function Diagram({ src, alt, caption }: DiagramProps) {
  const { t } = useTranslation();
  const [zoomed, setZoomed] = useState(false);

  return (
    <figure className="docs-diagram">
      <button
        type="button"
        onClick={() => setZoomed(true)}
        aria-label={`${t("docs.diagram.zoomIn")}：${alt}`}
        className="group relative block w-full cursor-zoom-in"
      >
        <img src={src} alt={alt} loading="lazy" />
        <span className="absolute top-2 right-2 flex items-center gap-1 rounded-md bg-black/60 px-2 py-1 text-xs text-white opacity-0 transition group-hover:opacity-100">
          <ZoomIn className="size-3.5" aria-hidden />
          {t("docs.diagram.zoomIn")}
        </span>
      </button>
      {caption ? <figcaption>{caption}</figcaption> : null}
      {zoomed ? <DiagramZoom src={src} label={alt} onClose={() => setZoomed(false)} /> : null}
    </figure>
  );
}

const MIN_SCALE = 1;
const MAX_SCALE = 8;

function clampScale(value: number): number {
  return Math.min(MAX_SCALE, Math.max(MIN_SCALE, value));
}

/**
 * 放大查看器：支持滚轮缩放（指向光标）、拖拽平移、双击切换、工具栏按钮与 Esc 关闭。
 * scale=1 时图片适配视口；放大后可平移查看局部细节。
 */
function DiagramZoom({
  src,
  label,
  onClose,
}: {
  src: string;
  label: string;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ px: number; py: number; ox: number; oy: number } | null>(null);

  /** 以 (cx, cy)（相对容器中心）为不动点缩放 factor 倍 */
  const zoomAt = useCallback(
    (factor: number, cx: number, cy: number) => {
      const next = clampScale(scale * factor);
      if (next === scale) return;
      if (next === MIN_SCALE) {
        setScale(MIN_SCALE);
        setOffset({ x: 0, y: 0 });
        return;
      }
      const ix = (cx - offset.x) / scale;
      const iy = (cy - offset.y) / scale;
      setScale(next);
      setOffset({ x: cx - ix * next, y: cy - iy * next });
    },
    [scale, offset],
  );

  // 用 ref 持有最新 zoomAt，wheel 监听只挂载一次（passive:false 才能 preventDefault）
  const zoomRef = useRef(zoomAt);
  zoomRef.current = zoomAt;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = el.getBoundingClientRect();
      const cx = event.clientX - rect.left - rect.width / 2;
      const cy = event.clientY - rect.top - rect.height / 2;
      zoomRef.current(event.deltaY < 0 ? 1.15 : 1 / 1.15, cx, cy);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const reset = () => {
    setScale(MIN_SCALE);
    setOffset({ x: 0, y: 0 });
  };

  const onPointerDown = (event: PointerEvent) => {
    if (scale <= MIN_SCALE) return;
    dragRef.current = { px: event.clientX, py: event.clientY, ox: offset.x, oy: offset.y };
    setDragging(true);
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const onPointerMove = (event: PointerEvent) => {
    const drag = dragRef.current;
    if (!drag) return;
    setOffset({ x: drag.ox + (event.clientX - drag.px), y: drag.oy + (event.clientY - drag.py) });
  };
  const onPointerUp = () => {
    dragRef.current = null;
    setDragging(false);
  };

  const onDoubleClick = (event: MouseEvent) => {
    const el = containerRef.current;
    if (!el) return;
    if (scale > MIN_SCALE) {
      reset();
      return;
    }
    const rect = el.getBoundingClientRect();
    zoomAt(2.5, event.clientX - rect.left - rect.width / 2, event.clientY - rect.top - rect.height / 2);
  };

  const stop = (event: SyntheticEvent) => event.stopPropagation();

  return (
    <div
      ref={containerRef}
      role="dialog"
      aria-modal="true"
      aria-label={`${t("docs.diagram.zoomIn")}：${label}`}
      className="fixed inset-0 z-50 touch-none overflow-hidden bg-black/85"
    >
      {/* 工具栏 */}
      <div
        className="absolute top-4 right-4 z-10 flex items-center gap-1.5"
        onPointerDown={stop}
        onDoubleClick={stop}
      >
        <span className="rounded-md bg-white/10 px-2 py-1 text-xs text-white tabular-nums">
          {Math.round(scale * 100)}%
        </span>
        <ToolButton label={t("docs.diagram.zoomIn")} onClick={() => zoomAt(1.3, 0, 0)}>
          <ZoomIn className="size-4" aria-hidden />
        </ToolButton>
        <ToolButton label={t("docs.diagram.zoomOut")} onClick={() => zoomAt(1 / 1.3, 0, 0)}>
          <ZoomOut className="size-4" aria-hidden />
        </ToolButton>
        <ToolButton label={t("docs.diagram.reset")} onClick={reset}>
          <RotateCcw className="size-4" aria-hidden />
        </ToolButton>
        <ToolButton label={t("docs.diagram.close")} onClick={onClose}>
          <X className="size-4" aria-hidden />
        </ToolButton>
      </div>

      {/* 操作提示 */}
      <div className="pointer-events-none absolute bottom-4 left-1/2 z-10 -translate-x-1/2 rounded-md bg-white/10 px-3 py-1 text-xs text-white/70">
        {t("docs.diagram.hint")}
      </div>

      {/* 画布：点击空白（未放大时）关闭 */}
      <div
        className="flex h-full w-full items-center justify-center"
        style={{ cursor: scale > MIN_SCALE ? (dragging ? "grabbing" : "grab") : "zoom-in" }}
        onClick={(event) => {
          if (event.target === event.currentTarget && scale === MIN_SCALE) onClose();
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onDoubleClick={onDoubleClick}
      >
        <img
          src={src}
          alt={label}
          draggable={false}
          onClick={stop}
          className="max-h-[90vh] max-w-[95vw] rounded-lg bg-white object-contain shadow-2xl select-none"
          style={{
            transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale})`,
            transition: dragging ? "none" : "transform 0.15s ease-out",
          }}
        />
      </div>
    </div>
  );
}

function ToolButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="rounded-md bg-white/10 p-2 text-white transition hover:bg-white/20"
    >
      {children}
    </button>
  );
}
