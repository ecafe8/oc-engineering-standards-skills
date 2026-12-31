"use client";

import { useEffect, useRef } from "react";
import { ExampleAnimateIcon } from "./animate-icon";
import type { MotionIconRef } from "./motion-icon-ref";

export interface StatusIndicatorProps {
  loading: boolean;
  label?: string;
}

/**
 * 业务状态接入模板:
 * 图标常挂载、空闲用 hidden 隐藏(不要用 {loading && <Icon />} 条件挂载),
 * 确保 useEffect 调用 startAnimate() 时 motion 订阅已就绪。
 */
export function StatusIndicator({ loading, label = "处理中…" }: StatusIndicatorProps) {
  const iconRef = useRef<MotionIconRef>(null);

  useEffect(() => {
    if (loading) {
      iconRef.current?.startAnimate();
    } else {
      iconRef.current?.startNormal();
    }
  }, [loading]);

  return (
    <span
      className={loading ? "inline-flex items-center gap-1.5 text-sm" : "hidden"}
      aria-live="polite"
    >
      <ExampleAnimateIcon ref={iconRef} className="cursor-default" />
      <span>{label}</span>
    </span>
  );
}
