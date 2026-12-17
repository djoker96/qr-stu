"use client";

import { useEffect, useRef } from "react";
import { RIBBON_FRAGMENT_SHADER, RIBBON_VERTEX_SHADER } from "@/lib/marketing-ribbon-shaders";
import styles from "@/app/home.module.css";

/** Reference ribbon, with its original shader and reduced-motion behavior. */
export function MarketingRibbon() {
  const holder = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const element = canvas.current;
    const container = holder.current;
    if (!element || !container) return;
    const gl = element.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: "low-power" });
    if (!gl) return;
    const program = gl.createProgram();
    const buffer = gl.createBuffer();
    if (!program || !buffer) return;
    const shaders: WebGLShader[] = [];
    let frame = 0;
    let visible = false;
    let last = 0;
    let time = 0;
    let contextLost = false;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;

    function setup() {
      for (const [type, source] of [[gl!.VERTEX_SHADER, RIBBON_VERTEX_SHADER], [gl!.FRAGMENT_SHADER, RIBBON_FRAGMENT_SHADER]] as const) {
        const shader = gl!.createShader(type);
        if (!shader) return false;
        shaders.push(shader);
        gl!.shaderSource(shader, source);
        gl!.compileShader(shader);
        if (!gl!.getShaderParameter(shader, gl!.COMPILE_STATUS)) return false;
        gl!.attachShader(program, shader);
      }
      gl!.linkProgram(program);
      if (!gl!.getProgramParameter(program, gl!.LINK_STATUS)) return false;
      gl!.useProgram(program);
      gl!.bindBuffer(gl!.ARRAY_BUFFER, buffer);
      gl!.bufferData(gl!.ARRAY_BUFFER, new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), gl!.STATIC_DRAW);
      const position = gl!.getAttribLocation(program, "position");
      gl!.enableVertexAttribArray(position);
      gl!.vertexAttribPointer(position, 3, gl!.FLOAT, false, 0, 0);
      const params = { _d: .5, _e: .5, _f: 2, _g: 3, _h: .04, _i: .4, _j: -.1, _k: -.7, _l: -.7, _m: .1, _n: 0, _o: 20, _p: .11, _q: .0085, _r: 4, _s: 1, _t: .68, _u: 0, _ta: 0, _fo: 0, _gr: 0, _fa: 0 };
      for (const [name, value] of Object.entries(params)) gl!.uniform1f(gl!.getUniformLocation(program, name), value);
      gl!.uniform3f(gl!.getUniformLocation(program, "_v"), 0, 0, 0);
      gl!.uniform3f(gl!.getUniformLocation(program, "_tc"), 1, 1, 1);
      gl!.uniform3f(gl!.getUniformLocation(program, "_tc2"), 1, 1, 1);
      return true;
    }
    if (!setup()) {
      shaders.forEach((shader) => gl.deleteShader(shader));
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      return;
    }

    function draw() {
      if (contextLost || !element || !container || !gl) return;
      const width = container.clientWidth;
      const height = container.clientHeight;
      if (!width || !height) return;
      const ratio = Math.min(1, Math.sqrt(1_000_000 / (width * height)));
      const pixelWidth = Math.round(width * ratio);
      const pixelHeight = Math.round(height * ratio);
      if (element.width !== pixelWidth || element.height !== pixelHeight) {
        element.width = pixelWidth;
        element.height = pixelHeight;
      }
      gl.viewport(0, 0, pixelWidth, pixelHeight);
      gl.uniform3f(gl.getUniformLocation(program, "_a"), pixelWidth, pixelHeight, 1);
      gl.uniform1f(gl.getUniformLocation(program, "_b"), 1);
      gl.uniform1f(gl.getUniformLocation(program, "_c"), time);
      gl.disable(gl.SCISSOR_TEST);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      const editor = Array.from(container.parentElement?.parentElement?.querySelectorAll<HTMLElement>(".public-qr-editor") ?? []).find((item) => item.offsetWidth > 0);
      if (editor) {
        const bounds = container.getBoundingClientRect();
        const card = editor.getBoundingClientRect();
        const top = Math.max(0, Math.min(pixelHeight, Math.ceil((card.top - bounds.top) * ratio)));
        const side = Math.max(0, Math.ceil((card.left - bounds.left) * ratio));
        gl.enable(gl.SCISSOR_TEST);
        const areas: Array<[number, number, number, number]> = [[0, pixelHeight - top, pixelWidth, top], [0, 0, side, pixelHeight - top], [pixelWidth - side, 0, side, pixelHeight - top]];
        for (const [x, y, w, h] of areas) {
          if (w > 0 && h > 0) { gl.scissor(x, y, w, h); gl.drawArrays(gl.TRIANGLES, 0, 3); }
        }
      } else gl.drawArrays(gl.TRIANGLES, 0, 3);
      element.dataset.ready = "true";
    }
    function animate(now: number) {
      frame = 0;
      if (!last || now - last >= 28) {
        if (last) time += (now - last) / 1000;
        last = now;
        draw();
      }
      frame = requestAnimationFrame(animate);
    }
    function sync() {
      cancelAnimationFrame(frame);
      frame = 0;
      last = 0;
      const running = visible && !document.hidden && !motion.matches && !connection?.saveData && !contextLost;
      container!.dataset.running = String(running);
      if (running) frame = requestAnimationFrame(animate);
      else draw();
    }
    function lost(event: Event) { event.preventDefault(); contextLost = true; sync(); }
    const observer = new IntersectionObserver(([entry]) => { visible = Boolean(entry?.isIntersecting); sync(); }, { rootMargin: "120px" });
    const resize = new ResizeObserver(draw);
    observer.observe(container);
    resize.observe(container);
    document.addEventListener("visibilitychange", sync);
    motion.addEventListener("change", sync);
    element.addEventListener("webglcontextlost", lost);
    draw();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      resize.disconnect();
      document.removeEventListener("visibilitychange", sync);
      motion.removeEventListener("change", sync);
      element.removeEventListener("webglcontextlost", lost);
      shaders.forEach((shader) => gl.deleteShader(shader));
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    };
  }, []);

  return <div className={styles.heroBackdrop} aria-hidden="true"><div ref={holder} className={styles.ribbon} data-marketing-ribbon><canvas ref={canvas} /></div></div>;
}
