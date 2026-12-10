"use client";

import { useEffect, useRef } from "react";

function paintBackdrop(context: CanvasRenderingContext2D, width: number, height: number, time: number) {
  context.clearRect(0, 0, width, height);

  const amplitude = Math.min(width, height) * 0.105;
  context.fillStyle = "#8ff2bc";

  for (let row = 0; row < 28; row++) {
    const depth = row / 27;
    const spread = width * (0.52 + depth * 0.65);
    const baseY = height * (0.43 + depth * depth * 0.36);
    const radius = 0.62 + depth * 0.83;
    context.globalAlpha = 0.28 + Math.sin(Math.PI * depth) * 0.37;
    context.beginPath();

    // Wider spacing and larger dots give each row more depth toward the foreground.
    for (let column = -34; column <= 34; column++) {
      const across = column / 34;
      const x = width * 0.5 + across * spread;
      if (x < 0 || x > width) continue;

      const crest = Math.sin(across * 6.8 + depth * 7.2 - time * 1.15);
      const ripple = Math.sin(across * 10.3 - depth * 4.8 - time * 0.72);
      const y = baseY + amplitude * (0.32 + depth * 0.68) * (crest * 0.65 + ripple * 0.35);
      context.moveTo(x + radius, y);
      context.arc(x, y, radius, 0, Math.PI * 2);
    }
    context.fill();
  }

  context.globalAlpha = 1;
}

export function LoginBackdrop({ active }: { active: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const elapsed = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let width = 0;
    let height = 0;
    let frame = 0;
    let lastPaint = 0;

    const tick = (now: number) => {
      if (!lastPaint || now - lastPaint >= 1000 / 30 - 1) {
        if (lastPaint) elapsed.current += Math.min(now - lastPaint, 66) / 1000;
        lastPaint = now;
        paintBackdrop(context, width, height, elapsed.current);
      }
      frame = requestAnimationFrame(tick);
    };

    function syncMotion() {
      if (active && !reducedMotion.matches && width && height) {
        frame ||= requestAnimationFrame(tick);
      } else {
        cancelAnimationFrame(frame);
        frame = 0;
        lastPaint = 0;
      }
    }

    const resize = () => {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      if (width && height) paintBackdrop(context, width, height, elapsed.current);
      syncMotion();
    };

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    reducedMotion.addEventListener("change", syncMotion);
    resize();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      reducedMotion.removeEventListener("change", syncMotion);
    };
  }, [active]);

  return <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 size-full" />;
}
