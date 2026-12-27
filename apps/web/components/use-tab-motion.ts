"use client";

import { useRef, useState, type AnimationEvent, type CSSProperties } from "react";

/**
 * One indicator slides to the chosen tab and the new panel enters from that tab's side.
 * The keyframes live in globals.css and only run when the visitor has not asked for less motion.
 */
export function useTabMotion() {
  const ref = useRef<HTMLSpanElement>(null);
  const [move, setMove] = useState<{ from: string; side: number }>();

  /** Call before selecting: it measures the indicator mid-flight, so a quick second choice never jumps. */
  function moveTo(index: number) {
    const tab = ref.current?.closest("[role=tablist]")?.querySelectorAll("[role=tab]")[index];
    if (!ref.current || !tab || tab.contains(ref.current)) return;
    const from = ref.current.getBoundingClientRect();
    const to = tab.getBoundingClientRect();
    if (!to.width) return;
    setMove({
      from: `translateX(${from.left - to.left}px) scaleX(${from.width / to.width})`,
      side: from.left < to.left ? 1 : -1,
    });
  }

  return {
    moveTo,
    /** Spread on the direct parent of the panels. Nothing animates until the first choice. */
    root: {
      style: move && { "--tab-side": move.side } as CSSProperties,
      "data-tab-motion": move && "",
      // Disarm once the panel has arrived (a lazy one may come late): CSS replays an animation
      // whenever a hidden panel is shown again.
      onAnimationEnd: (event: AnimationEvent) => { if (event.animationName === "tab-enter") setMove(undefined); },
    },
    /** Spread on a span rendered inside the selected tab only. */
    indicator: {
      ref, "data-tab-indicator": "", "aria-hidden": true,
      // Set here and not on the root: tab lists nest, and custom properties inherit.
      style: move && { "--tab-from": move.from } as CSSProperties,
    },
  };
}
