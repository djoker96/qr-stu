import { useState, type KeyboardEvent, type PointerEvent } from "react";

// Both plots use equally spaced buckets. Padding is excluded from hit testing.
export function useChartCursor(count: number, left = 0, right = 0) {
  const [cursor, setCursor] = useState<number | null>(null);
  const hover = cursor !== null && cursor < count ? cursor : null;
  const index = hover ?? count - 1;
  function pick(event: PointerEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const ratio = (event.clientX - rect.left - left) / Math.max(1, rect.width - left - right);
    setCursor(Math.max(0, Math.min(count - 1, Math.floor(ratio * count))));
  }
  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    switch (event.key) {
      case "ArrowDown":
      case "ArrowLeft": setCursor(Math.max(0, index - 1)); break;
      case "ArrowUp":
      case "ArrowRight": setCursor(Math.min(count - 1, index + 1)); break;
      case "Home": setCursor(0); break;
      case "End": setCursor(count - 1); break;
      case "Escape": setCursor(null); break;
      default: return;
    }
    event.preventDefault();
  }
  return {
    hover, index,
    props: {
      role: "slider",
      tabIndex: 0,
      "aria-valuemin": 1,
      "aria-valuemax": count,
      "aria-valuenow": index + 1,
      onKeyDown,
      onFocus: () => setCursor(count - 1),
      onBlur: () => setCursor(null),
      onPointerDown(event: PointerEvent<HTMLDivElement>) {
        event.currentTarget.focus({ preventScroll: true });
        pick(event);
      },
      onPointerMove: pick,
      onPointerLeave(event: PointerEvent<HTMLDivElement>) {
        if (event.pointerType !== "touch") setCursor(null);
      },
      onPointerCancel: () => setCursor(null),
    },
  };
}
