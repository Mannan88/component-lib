"use client";

import { useEffect, useRef } from "react";
import { CANVAS_BG } from "./theme";

/** Max number of points the GLSL shader can hold for the trail. */
export const MAX_TRAIL_POINTS = 64;

export interface SketchTrailProps {
  /** Any image URL (CORS-enabled), local /public path, or blob: URL */
  src: string;
  /** Colour of the sketch lines (hex) */
  lineColor?: string;
  /** Colour of the "paper" inside the trail (hex) */
  paperColor?: string;
  /** Canvas background (letterbox area when fit="contain") */
  backgroundColor?: string;
  /** Trail thickness in CSS px */
  trailWidth?: number;
  /** Trail length in points (1 – 64). More points = longer trail */
  trailLength?: number;
  /** Time in ms before a trail point fully fades */
  lifespan?: number;
  /** Cursor follow smoothing in ms (0 = raw pointer) */
  smoothing?: number;
  /** 0 = constant width, 1 = tail shrinks to a point */
  taper?: number;
  /** Edge sensitivity – higher draws more lines */
  sensitivity?: number;
  /** Blur before edge detection (0 = fine detail, 4 = only big shapes) */
  detail?: number;
  /** Line thickness of the sketch (in image texels) */
  lineThickness?: number;
  /** Brightness of the untouched image (0 – 1) */
  baseBrightness?: number;
  fit?: "cover" | "contain";
  className?: string;
}

const DEFAULTS: Required<Omit<SketchTrailProps, "src" | "className">> = {
  lineColor: "#000000",
  paperColor: "#ffffff",
  backgroundColor: CANVAS_BG,
  trailWidth: 120,
  trailLength: 40,
  lifespan: 1200,
  smoothing: 45,
  taper: 0.6,
  sensitivity: 2.2,
  detail: 1,
  lineThickness: 1.2,
  baseBrightness: 1,
  fit: "cover",
};

const VERT = `
#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}
`.trim();

const FRAG = `
#version 300 es
precision highp float;

uniform sampler2D u_tex;
uniform vec2  u_res;        // canvas size (device px)
uniform vec2  u_img;        // image size (px)
uniform vec3  u_bg;
uniform vec3  u_line;
uniform vec3  u_paper;
uniform vec3  u_pts[${MAX_TRAIL_POINTS}];   // x, y (device px, origin bottom-left), age 0..1 (>=1 = unused)
uniform float u_halfWidth;
uniform float u_feather;
uniform float u_taper;
uniform float u_sens;
uniform float u_lod;
uniform float u_thick;
uniform float u_base;
uniform float u_contain;

out vec4 outColor;

float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
float L(vec2 uv) { return luma(textureLod(u_tex, uv, u_lod).rgb); }

void main() {
  vec2 frag = gl_FragCoord.xy;

  // cover / contain mapping
  float sCover   = max(u_res.x / u_img.x, u_res.y / u_img.y);
  float sContain = min(u_res.x / u_img.x, u_res.y / u_img.y);
  float s  = mix(sCover, sContain, u_contain);
  vec2 uv  = (frag - 0.5 * u_res) / (u_img * s) + 0.5;

  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
    outColor = vec4(u_bg, 1.0);
    return;
  }

  vec3 base = texture(u_tex, uv).rgb * u_base;

  // ---- trail mask: distance to each segment, faded by age ----
  float mask = 0.0;
  for (int i = 0; i < ${MAX_TRAIL_POINTS - 1}; i++) {
    vec3 a = u_pts[i];
    vec3 b = u_pts[i + 1];
    if (a.z >= 1.0 || b.z >= 1.0) continue;

    vec2 pa = frag - a.xy;
    vec2 ba = b.xy - a.xy;
    float h   = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
    float age = mix(a.z, b.z, h);
    float r   = u_halfWidth * (1.0 - age * u_taper);
    float d   = length(pa - ba * h);

    float cover = 1.0 - smoothstep(r - u_feather, r, d);
    float fade  = 1.0 - smoothstep(0.7, 1.0, age);
    mask = max(mask, cover * fade);
  }

  if (mask <= 0.001) {
    outColor = vec4(base, 1.0);
    return;
  }

  // ---- Sobel edge detection (only where the trail is) ----
  vec2 t = u_thick / u_img;
  float tl = L(uv + t * vec2(-1.0,  1.0));
  float tc = L(uv + t * vec2( 0.0,  1.0));
  float tr = L(uv + t * vec2( 1.0,  1.0));
  float ml = L(uv + t * vec2(-1.0,  0.0));
  float mr = L(uv + t * vec2( 1.0,  0.0));
  float bl = L(uv + t * vec2(-1.0, -1.0));
  float bc = L(uv + t * vec2( 0.0, -1.0));
  float br = L(uv + t * vec2( 1.0, -1.0));

  float gx = -tl - 2.0 * ml - bl + tr + 2.0 * mr + br;
  float gy = -tl - 2.0 * tc - tr + bl + 2.0 * bc + br;
  float edge = length(vec2(gx, gy)) * u_sens;

  float ink    = smoothstep(0.30, 0.55, edge);
  vec3 sketch  = mix(u_paper, u_line, ink);

  outColor = vec4(mix(base, sketch, mask), 1.0);
}
`.trim();

function hexToRgb(hex: string): [number, number, number] {
  let h = hex.replace("#", "").trim();
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  if (!/^[0-9a-f]{6}$/i.test(h)) return [0, 0, 0];
  const n = parseInt(h, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function compile(gl: WebGL2RenderingContext, type: number, src: string) {
  const sh = gl.createShader(type)!;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(sh);
    gl.deleteShader(sh);
    throw new Error("Shader compile error: " + log);
  }
  return sh;
}

interface GLState {
  gl: WebGL2RenderingContext;
  tex: WebGLTexture | null;
  img: [number, number];
}

export default function SketchTrail(props: SketchTrailProps) {
  const { src, className } = props;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const propsRef = useRef({ ...DEFAULTS, ...props });
  const glRef = useRef<GLState | null>(null);

  // keep latest props available to the render loop without re-creating GL
  useEffect(() => {
    propsRef.current = { ...DEFAULTS, ...props };
  });

  // ---------- GL init + render loop ----------
  useEffect(() => {
    const canvas = canvasRef.current!;
    const gl = canvas.getContext("webgl2", { antialias: false, alpha: false });
    if (!gl) {
      console.error("WebGL2 not supported");
      return;
    }

    const prog = gl.createProgram()!;
    const vs = compile(gl, gl.VERTEX_SHADER, VERT);
    const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG);
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      console.error(gl.getProgramInfoLog(prog));
      return;
    }
    gl.useProgram(prog);

    const names = [
      "u_tex", "u_res", "u_img", "u_bg", "u_line", "u_paper", "u_pts",
      "u_halfWidth", "u_feather", "u_taper", "u_sens", "u_lod", "u_thick",
      "u_base", "u_contain",
    ] as const;
    const U = {} as Record<(typeof names)[number], WebGLUniformLocation | null>;
    names.forEach((n) => (U[n] = gl.getUniformLocation(prog, n)));

    const state: GLState = { gl, tex: null, img: [1, 1] };
    glRef.current = state;

    // ---------- sizing ----------
    let dpr = 1;
    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.floor(canvas.clientWidth * dpr));
      const h = Math.max(1, Math.floor(canvas.clientHeight * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
    };
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    resize();

    // ---------- pointer / trail ----------
    type Pt = { x: number; y: number; t: number };
    const pts: Pt[] = [];
    const target = { x: 0, y: 0 };
    const smooth = { x: 0, y: 0 };
    let active = false;
    let fresh = true;
    const SPACING = 6; // device-independent px between trail points

    const onMove = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      const sx = canvas.width / r.width;
      const sy = canvas.height / r.height;
      target.x = (e.clientX - r.left) * sx;
      target.y = (r.height - (e.clientY - r.top)) * sy; // flip Y for GL
      if (fresh) {
        smooth.x = target.x;
        smooth.y = target.y;
        fresh = false;
      }
      active = true;
    };
    const onLeave = () => {
      active = false;
      fresh = true;
    };
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerdown", onMove);
    canvas.addEventListener("pointerleave", onLeave);
    canvas.addEventListener("pointercancel", onLeave);

    // ---------- loop ----------
    const arr = new Float32Array(MAX_TRAIL_POINTS * 3);
    let last = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const P = propsRef.current;
      const dt = Math.min(now - last, 50);
      last = now;

      resize();
      gl.viewport(0, 0, canvas.width, canvas.height);

      const bg = hexToRgb(P.backgroundColor);
      if (!state.tex) {
        gl.clearColor(bg[0], bg[1], bg[2], 1);
        gl.clear(gl.COLOR_BUFFER_BIT);
        return;
      }

      // smooth follow
      if (active) {
        const k = P.smoothing <= 0 ? 1 : 1 - Math.exp(-dt / P.smoothing);
        smooth.x += (target.x - smooth.x) * k;
        smooth.y += (target.y - smooth.y) * k;

        const lp = pts[pts.length - 1];
        const minDist = SPACING * dpr;
        if (!lp || Math.hypot(smooth.x - lp.x, smooth.y - lp.y) > minDist) {
          pts.push({ x: smooth.x, y: smooth.y, t: now });
        }
      }

      // prune by lifespan + length
      const maxLen = Math.max(1, Math.min(MAX_TRAIL_POINTS, Math.round(P.trailLength)));
      while (pts.length && now - pts[0].t > P.lifespan) pts.shift();
      while (pts.length > maxLen) pts.shift();

      // upload points (oldest -> newest)
      arr.fill(0);
      for (let i = 0; i < MAX_TRAIL_POINTS; i++) arr[i * 3 + 2] = 2; // unused
      const n = pts.length;
      for (let i = 0; i < n; i++) {
        const p = pts[i];
        const fromHead = n - 1 - i;
        const ageT = (now - p.t) / P.lifespan;
        const ageI = fromHead / maxLen;
        arr[i * 3] = p.x;
        arr[i * 3 + 1] = p.y;
        arr[i * 3 + 2] = Math.min(1, Math.max(ageT, ageI));
      }
      if (n === 1) {
        // single point -> draw a dot
        arr[3] = arr[0];
        arr[4] = arr[1];
        arr[5] = arr[2];
      }

      const line = hexToRgb(P.lineColor);
      const paper = hexToRgb(P.paperColor);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, state.tex);
      gl.uniform1i(U.u_tex, 0);
      gl.uniform2f(U.u_res, canvas.width, canvas.height);
      gl.uniform2f(U.u_img, state.img[0], state.img[1]);
      gl.uniform3f(U.u_bg, bg[0], bg[1], bg[2]);
      gl.uniform3f(U.u_line, line[0], line[1], line[2]);
      gl.uniform3f(U.u_paper, paper[0], paper[1], paper[2]);
      gl.uniform3fv(U.u_pts, arr);
      gl.uniform1f(U.u_halfWidth, (P.trailWidth * dpr) / 2);
      gl.uniform1f(U.u_feather, 1.5 * dpr);
      gl.uniform1f(U.u_taper, P.taper);
      gl.uniform1f(U.u_sens, P.sensitivity);
      gl.uniform1f(U.u_lod, P.detail);
      gl.uniform1f(U.u_thick, P.lineThickness);
      gl.uniform1f(U.u_base, P.baseBrightness);
      gl.uniform1f(U.u_contain, P.fit === "contain" ? 1 : 0);

      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerdown", onMove);
      canvas.removeEventListener("pointerleave", onLeave);
      canvas.removeEventListener("pointercancel", onLeave);
      if (state.tex) gl.deleteTexture(state.tex);
      gl.deleteProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      glRef.current = null;
    };
  }, []);

  // ---------- (re)load texture whenever src changes ----------
  useEffect(() => {
    let cancelled = false;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const s = glRef.current;
      if (cancelled || !s) return;
      const { gl } = s;
      const tex = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (s.tex) gl.deleteTexture(s.tex);
      s.tex = tex;
      s.img = [img.naturalWidth, img.naturalHeight];
    };
    img.onerror = () => console.error("SketchTrail: failed to load image", src);
    img.src = src;
    return () => {
      cancelled = true;
    };
  }, [src]);

  return (
    <canvas
      ref={canvasRef}
      className={`block h-full w-full cursor-crosshair ${className ?? ""}`}
      style={{ touchAction: "none" }}
    />
  );
}
