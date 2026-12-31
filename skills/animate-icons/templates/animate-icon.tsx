"use client";

import type { Variants } from "motion/react";
import { motion, useAnimation } from "motion/react";
import { forwardRef, useImperativeHandle } from "react";
// 按项目既定路径替换为实际的 MotionIconRef 与 cn 导入
import type { MotionIconRef } from "./motion-icon-ref";

export interface AnimateIconProps {
  className?: string;
}

const partVariants: Variants = {
  normal: {
    rotate: 0,
    x: 0,
    y: 0,
    transition: { type: "spring", stiffness: 300, damping: 24 },
  },
  animate: {
    // 多关键帧数组必须使用 tween(ease),严禁写 type: "spring" 或 bounce
    rotate: [0, -6, 6, 0],
    y: [0, -1.5, 0, -1.5, 0],
    transition: {
      duration: 1.2,
      ease: "easeInOut",
      repeat: Number.POSITIVE_INFINITY,
    },
  },
};

/**
 * 双模式动态图标模板:
 * - 传 ref: 由外部业务状态调用 startAnimate() / startNormal() 驱动,悬停自动让位。
 * - 不传 ref: 悬停自动启停动画。
 * - 若包含 SVG path 的 `d` 属性形变 keyframes,请在组件内补一个 mount `useEffect(() => { void controls.start("normal"); }, [controls])`。
 */
export const ExampleAnimateIcon = forwardRef<MotionIconRef, AnimateIconProps>(
  ({ className }, ref) => {
    const controls = useAnimation();

    useImperativeHandle(ref, () => ({
      startAnimate: () => {
        void controls.start("animate");
      },
      startNormal: () => {
        void controls.start("normal");
      },
    }));

    const handleMouseEnter = () => {
      if (ref) return;
      void controls.start("animate");
    };

    const handleMouseLeave = () => {
      if (ref) return;
      void controls.start("normal");
    };

    return (
      <div
        className={[
          "flex cursor-pointer select-none items-center justify-center rounded-md transition-colors duration-200",
          className,
        ]
          .filter(Boolean)
          .join(" ")}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="1em"
          height="1em"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <title>Example Animate Icon</title>
          <motion.path
            d="M12 3v18M3 12h18"
            variants={partVariants}
            initial="normal"
            animate={controls}
          />
        </svg>
      </div>
    );
  },
);

ExampleAnimateIcon.displayName = "ExampleAnimateIcon";
