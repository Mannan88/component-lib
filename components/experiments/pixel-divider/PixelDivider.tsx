"use client";

import { useEffect, useMemo, useRef } from "react";

export type PixelDividerProps = {
  /** Colour the divider starts on. */
  from?: string;
  /** Colour the divider sweeps to. */
  to?: string;
  /** Accent colours mixed into the wiping edge. */
  palette?: readonly string[];
  /** Cell size in CSS px on desktop. */
  cell?: number;
  /** Cell size in CSS px below 640px. Falls back to 70% of `cell`. */
  mobileCell?: number;
  /** Extra scroll distance, in viewport heights, after the sticky canvas. */
  range?: number;
  /** Horizontal swipe bias (0 = vertical only, 1 = strong left-to-right swipe). */
  swipe?: number;
  drift?: number;
  jagged?: number;
  scatter?: number;
  stepWidth?: number;
  seed?: number | "random";
  glyphs?: string;
  glyphColor?: string;
  /** Easing duration in ms. Lower = snappier. */
  smoothing?: number;
  /** Reports scroll progress from 0 to 1. */
  onProgress?: (progress: number) => void;
  className?: string;
};

const clamp = (value: number, min = 0, max = 1) =>
  Math.min(max, Math.max(min, value));

const hash2 = (x: number, y: number, seed: number) => {
  let h =
    Math.imul(x | 0, 374761393) ^
    Math.imul(y | 0, 668265263) ^
    Math.imul(seed | 0, 1013904223);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
};

const valueNoise1 = (x: number, seed: number) => {
  const i = Math.floor(x);
  const f = x - i;
  const s = f * f * (3 - 2 * f);
  const a = hash2(i, 0, seed);
  const b = hash2(i + 1, 0, seed);
  return (a + (b - a) * s) * 2 - 1;
};

const buildColumnNoise = (cols: number, seed: number, stepWidth: number) => {
  const out = new Float32Array(cols);
  const s = seed ^ 0x9e3779b1;
  for (let c = 0; c < cols; c++) {
    out[c] =
      0.7 * valueNoise1(c / stepWidth, s) +
      0.3 * valueNoise1(c / (stepWidth * 0.4) + 31.7, s + 7);
  }
  return out;
};

export default function PixelDivider({
  from = "#5e16eb",
  to = "#f2f4f7",
  palette = ["#9b7bff", "#35d4f4", "#ff70b0", "#ffc42e"],
  cell = 40,
  mobileCell,
  range = 140,
  swipe = 0.45,
  drift = 2,
  jagged = 0.2,
  scatter = 0.5,
  stepWidth = 4,
  seed = "random",
  glyphs = "",
  glyphColor = "rgba(10,10,10,0.28)",
  smoothing = 700,
  onProgress,
  className,
}: PixelDividerProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const onProgressRef = useRef(onProgress);
  onProgressRef.current = onProgress;
  const seedNum = useMemo(
    () => (seed === "random" ? Math.floor(Math.random() * 2 ** 31) : seed),
    [seed],
  );

  useEffect(() => {
    const scroller = scrollRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!scroller || !canvas || !ctx) return;

    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    let cols = 1;
    let rows = 1;
    let cs = 1;
    let colNoise = new Float32Array(1);
    let raf = 0;
    let lastFrame = performance.now();
    let shown = 0;
    let lastKey = "";

    const layout = () => {
      const width = scroller.clientWidth || 1;
      const height = scroller.clientHeight || 1;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const baseCell = width < 640 ? (mobileCell ?? cell * 0.7) : cell;
      cs = Math.max(2, Math.round(baseCell * dpr));
      cols = Math.max(2, Math.ceil((width * dpr) / cs));
      rows = Math.max(3, Math.ceil((height * dpr) / cs));

      canvas.width = Math.round(width * dpr);
      canvas.height = rows * cs;
      canvas.style.width = "100%";
      canvas.style.height = `${(rows * cs) / dpr}px`;

      colNoise = buildColumnNoise(cols, seedNum, Math.max(1, stepWidth));
      lastKey = "";
    };

    const progress = () => {
      const max = scroller.scrollHeight - scroller.clientHeight;
      return max <= 0 ? 0 : clamp(scroller.scrollTop / max);
    };

    const draw = (p: number) => {
      const width = canvas.width;
      const height = canvas.height;
      if (width <= 0 || height <= 0) return;

      ctx.clearRect(0, 0, width, height);

      const swipeBias = clamp(swipe);
      const maxT = 1 + swipeBias * 0.5 + jagged + scatter;
      const f0 = -0.2 - swipeBias * 0.2;
      const f1 = maxT + 0.05;
      const front = f0 + (f1 - f0) * p;
      const shift = Math.floor(p * drift);
      const glyphCells: Array<{ x: number; y: number; ch: string }> = [];

      for (let i = 0; i < rows; i++) {
        const y = rows > 1 ? i / (rows - 1) : 0;
        const amp = y ** 0.65;
        const top = height - (i + 1) * cs;

        for (let c = 0; c < cols; c++) {
          const xNorm = cols > 1 ? c / (cols - 1) : 0;
          const u = hash2(c, i - shift, seedNum) * 2 - 1;
          const cellN = Math.sign(u) * Math.abs(u) ** 1.3;
          const base = y;
          const swipeTerm = xNorm * swipeBias * 0.85;
          const t =
            base * (1 - swipeBias * 0.35) +
            swipeTerm +
            amp * (jagged * (colNoise[c] ?? 0) + scatter * cellN);

          const flipped = p > 0 && t <= front;
          const x = c * cs;
          ctx.fillStyle = flipped ? to : from;
          ctx.fillRect(x, top, cs, cs);

          const edgeDist = Math.abs(t - front);
          if (palette.length > 0 && edgeDist < 0.22) {
            const mix = 1 - edgeDist / 0.22;
            const pick =
              palette[
                Math.floor(
                  hash2(c + 17, i - shift + 7, seedNum) * palette.length,
                ) % palette.length
              ];
            ctx.fillStyle = pick;
            ctx.globalAlpha = 0.18 + mix * 0.42;
            ctx.fillRect(x, top, cs, cs);
            ctx.globalAlpha = 1;
          }

          if (
            glyphs &&
            edgeDist < 0.16 &&
            hash2(c + 977, i - shift, seedNum) > 0.5
          ) {
            glyphCells.push({
              x,
              y: top,
              ch: glyphs[
                Math.floor(
                  hash2(c + 31, i - shift + 5, seedNum) * glyphs.length,
                )
              ],
            });
          }
        }
      }

      if (glyphCells.length > 0) {
        ctx.fillStyle = glyphColor;
        ctx.font = `700 ${Math.max(8, Math.round(cs * 0.5))}px ui-monospace, Menlo, Consolas, monospace`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        for (const glyph of glyphCells) {
          ctx.fillText(
            glyph.ch,
            glyph.x + cs / 2,
            glyph.y + cs / 2 + cs * 0.03,
          );
        }
      }
    };

    const tick = () => {
      raf = 0;
      const target = progress();
      onProgressRef.current?.(target);
      const now = performance.now();
      const dt = Math.min((now - lastFrame) / 1000, 0.1);
      lastFrame = now;

      const alpha = reduceMotion
        ? 1
        : 1 - Math.exp(-(dt * 1000) / Math.max(1, smoothing));
      shown += (target - shown) * alpha;
      if (reduceMotion || Math.abs(target - shown) < 0.0005) shown = target;

      const key = `${shown.toFixed(4)}|${cols}|${rows}|${from}|${to}|${seedNum}`;
      if (key !== lastKey) {
        lastKey = key;
        draw(shown);
      }
      if (shown !== target) schedule();
    };

    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(tick);
    };

    const relayout = () => {
      layout();
      shown = progress();
      lastFrame = performance.now();
      draw(shown);
      if (shown !== progress()) schedule();
    };

    relayout();

    const ro = new ResizeObserver(relayout);
    ro.observe(scroller);
    const onScroll = () => schedule();
    scroller.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", relayout);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      scroller.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", relayout);
    };
  }, [
    from,
    to,
    palette,
    cell,
    mobileCell,
    swipe,
    drift,
    jagged,
    scatter,
    stepWidth,
    seedNum,
    glyphs,
    glyphColor,
    smoothing,
  ]);

  return (
    <div
      ref={scrollRef}
      className={`relative h-full w-full touch-pan-y overflow-x-hidden overflow-y-auto overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${className ?? ""}`}
    >
      <div
        aria-hidden="true"
        className="sticky top-0 h-full w-full overflow-hidden"
        style={{ backgroundColor: from === "transparent" ? undefined : from }}
      >
        <canvas
          ref={canvasRef}
          className="block"
          style={{ display: "block" }}
        />
      </div>
      <div
        aria-hidden="true"
        className="pointer-events-none"
        style={{ height: `${Math.max(0, range)}svh` }}
      />
    </div>
  );
}
