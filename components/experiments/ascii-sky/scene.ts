import * as THREE from "three";
import { CloudSim } from "./cloudSim";
import {
  type AsciiSkyConfig,
  type AsciiSkyControlValues,
  applyAsciiSkyControls,
  MAX_CLOUDS,
  pointerTurbulenceScale,
} from "./config";
import { buildGlyphAtlas } from "./glyphAtlas";
import { compositeFragment, fieldFragment, fullscreenVertex } from "./shaders";

export type AsciiSkyScene = { dispose: () => void };

type AsciiSkySceneOptions = {
  /** Read the mutable params ref on every frame; never a React state value. */
  getParams: () => AsciiSkyControlValues;
  fontFamily?: string;
  interactive?: boolean;
  signal?: AbortSignal;
  onReady?: () => void;
};

function resolveFontFamily(fontFamily?: string) {
  if (fontFamily) return fontFamily;

  const styles = getComputedStyle(document.documentElement);
  const fromTheme =
    styles.getPropertyValue("--font-geist-mono").trim() ||
    styles.getPropertyValue("--font-mono").trim();

  return fromTheme || "ui-monospace, Menlo, Consolas, monospace";
}

export async function createAsciiSkyScene(
  container: HTMLElement,
  config: AsciiSkyConfig,
  options: AsciiSkySceneOptions,
): Promise<AsciiSkyScene> {
  const { signal, interactive = true } = options;
  if (signal?.aborted) return { dispose() {} };

  // Apply the current control values before any GPU resource is created.
  const initialParams = options.getParams();
  applyAsciiSkyControls(config, initialParams);

  const reduceMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;

  // The dithered look does not benefit from MSAA, and it is very expensive at DPR 2.
  const renderer = new THREE.WebGLRenderer({
    antialias: false,
    alpha: false,
    powerPreference: "high-performance",
  });
  renderer.autoClear = false;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.style.display = "block";
  renderer.domElement.setAttribute("aria-hidden", "true");

  const disposers: Array<() => void> = [];
  const addDisposer = (fn: () => void) => void disposers.push(fn);
  let disposed = false;
  let stopLoop = () => {};

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    for (let i = disposers.length - 1; i >= 0; i--) disposers[i]();
  };

  addDisposer(() => {
    renderer.dispose();
    renderer.forceContextLoss();
  });
  addDisposer(() => renderer.domElement.remove());

  try {
    // Wait for the page font so the glyphs match the site.
    const family = resolveFontFamily(options.fontFamily);
    try {
      await document.fonts.load(`${config.ascii.fontWeight} 40px ${family}`);
    } catch {
      // Fall back to whatever monospace is available.
    }
    if (signal?.aborted || disposed) {
      dispose();
      return { dispose };
    }

    let atlas = buildGlyphAtlas(
      config.ascii.ramp,
      family,
      config.ascii.fontWeight,
      config.ascii.cellHeight,
    );
    let lastGlyphSize = config.ascii.cellHeight;

    // ---------- 2D passes: cloud field -> ASCII composite ----------
    const quadGeo = new THREE.PlaneGeometry(2, 2);
    const orthoCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const sim = new CloudSim(config);
    sim.motion = reduceMotion ? 0.3 : 1;

    const cloudVecs = Array.from(
      { length: MAX_CLOUDS },
      () => new THREE.Vector4(),
    );
    const seedVecs = Array.from(
      { length: MAX_CLOUDS },
      () => new THREE.Vector4(),
    );

    // R8 is plenty for one density channel and uses a quarter of the memory of RGBA8.
    const fieldTarget = new THREE.WebGLRenderTarget(2, 2, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      format: THREE.RedFormat,
      depthBuffer: false,
      type: THREE.UnsignedByteType,
    });

    const fieldMat = new THREE.ShaderMaterial({
      vertexShader: fullscreenVertex,
      fragmentShader: fieldFragment,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        uRes: { value: new THREE.Vector2(1, 1) },
        uCell: {
          value: new THREE.Vector2(
            config.ascii.cellWidth,
            config.ascii.cellHeight,
          ),
        },
        uTime: { value: 0 },
        uCount: { value: 0 },
        uClouds: { value: cloudVecs },
        uSeeds: { value: seedVecs },
        uPointer: { value: new THREE.Vector2(-9999, -9999) },
        uPointerPower: { value: 0 },
        uPointerRadius: { value: config.fluff.radius },
        uErosion: { value: config.clouds.edgeErosion },
      },
    });
    const fieldScene = new THREE.Scene();
    fieldScene.add(new THREE.Mesh(quadGeo, fieldMat));

    const compositeMat = new THREE.ShaderMaterial({
      vertexShader: fullscreenVertex,
      fragmentShader: compositeFragment,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        uRes: { value: new THREE.Vector2(1, 1) },
        uDpr: { value: 1 },
        uCell: {
          value: new THREE.Vector2(
            config.ascii.cellWidth,
            config.ascii.cellHeight,
          ),
        },
        uGrid: { value: new THREE.Vector2(1, 1) },
        uTime: { value: 0 },
        uField: { value: fieldTarget.texture },
        uAtlas: { value: atlas.texture },
        uGlyphs: { value: atlas.count },
        uSkyTop: { value: new THREE.Color(config.palette.skyTop) },
        uSkyBottom: { value: new THREE.Color(config.palette.skyBottom) },
        uCloud: { value: new THREE.Color(config.palette.cloud) },
        uLevels: { value: config.sky.levels },
        uDitherPx: { value: config.sky.ditherPx },
        uGrain: { value: config.sky.grain },
        uStars: { value: config.sky.starBrightness },
        uCloudFill: { value: config.ascii.cloudFill },
        uThreshold: { value: config.ascii.visibleThreshold },
        uGlyphBias: { value: config.ascii.glyphBias },
      },
    });
    const skyScene = new THREE.Scene();
    skyScene.add(new THREE.Mesh(quadGeo, compositeMat));

    addDisposer(() => atlas.texture.dispose()); // disposes the latest atlas after rebuilds
    addDisposer(() => fieldMat.dispose());
    addDisposer(() => compositeMat.dispose());
    addDisposer(() => fieldTarget.dispose());
    addDisposer(() => quadGeo.dispose());

    // ---------- CSS theme tokens: sky/cloud colours follow global.css ----------
    const applyTheme = () => {
      if (disposed) return;
      const styles = getComputedStyle(document.documentElement);
      const read = (name: string, fallback: string) =>
        styles.getPropertyValue(name).trim() || fallback;

      compositeMat.uniforms.uSkyTop.value.set(
        read("--sky-top", config.palette.skyTop),
      );
      compositeMat.uniforms.uSkyBottom.value.set(
        read("--sky-bottom", config.palette.skyBottom),
      );
      compositeMat.uniforms.uCloud.value.set(
        read("--cloud", config.palette.cloud),
      );
      const stars = Number.parseFloat(read("--stars", "0")) || 0;
      compositeMat.uniforms.uStars.value = stars * config.sky.starBrightness;
    };
    applyTheme();
    const themeObserver = new MutationObserver(applyTheme);
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    addDisposer(() => themeObserver.disconnect());
    const colorScheme = window.matchMedia("(prefers-color-scheme: dark)");
    colorScheme.addEventListener("change", applyTheme);
    addDisposer(() => colorScheme.removeEventListener("change", applyTheme));

    // ---------- sizing ----------
    let W = 1;
    let H = 1;
    let dpr = 1;
    let lastW = 0;
    let lastH = 0;
    let lastDpr = 0;
    let bounds = container.getBoundingClientRect();
    const updateBounds = () => {
      bounds = container.getBoundingClientRect();
    };

    /** Re-applies cell uniforms/field target size after a resize OR a glyphSize change. */
    const updateCellUniforms = () => {
      const scale = W < 640 ? config.ascii.mobileCellScale : 1;
      const cw = Math.max(1, config.ascii.cellWidth * scale);
      const ch = Math.max(1, config.ascii.cellHeight * scale);
      const cols = Math.max(1, Math.ceil(W / cw));
      const rows = Math.max(1, Math.ceil(H / ch));
      if (fieldTarget.width !== cols || fieldTarget.height !== rows) {
        fieldTarget.setSize(cols, rows);
      }

      fieldMat.uniforms.uRes.value.set(W, H);
      fieldMat.uniforms.uCell.value.set(cw, ch);
      compositeMat.uniforms.uRes.value.set(W, H);
      compositeMat.uniforms.uDpr.value = dpr;
      compositeMat.uniforms.uCell.value.set(cw, ch);
      compositeMat.uniforms.uGrid.value.set(cols, rows);
    };

    const resize = () => {
      const nextW = Math.max(container.clientWidth, 1);
      const nextH = Math.max(container.clientHeight, 1);
      const nextDpr = Math.min(window.devicePixelRatio || 1, config.maxDpr);
      W = nextW;
      H = nextH;
      updateBounds();

      if (nextW !== lastW || nextH !== lastH || nextDpr !== lastDpr) {
        lastW = nextW;
        lastH = nextH;
        lastDpr = nextDpr;
        dpr = nextDpr;
        renderer.setPixelRatio(dpr);
        renderer.setSize(W, H);
        sim.resize(W, H);
      }

      updateCellUniforms();
      fieldMat.uniforms.uCount.value = sim.clouds.length;
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);
    addDisposer(() => ro.disconnect());

    // ---------- pointer (cached rect: no getBoundingClientRect() per event) ----------
    const pointer = { x: 0, y: 0, active: false };
    const setPointer = (e: PointerEvent) => {
      pointer.x = e.clientX - bounds.left;
      pointer.y = e.clientY - bounds.top;
      pointer.active =
        bounds.width > 0 &&
        bounds.height > 0 &&
        pointer.x >= 0 &&
        pointer.y >= 0 &&
        pointer.x <= bounds.width &&
        pointer.y <= bounds.height;
    };
    const onMove = (e: PointerEvent) => setPointer(e);
    const onDown = (e: PointerEvent) => {
      setPointer(e);
      if (pointer.active) sim.burst(pointer.x, pointer.y);
    };
    const onLeave = () => {
      pointer.active = false;
    };

    if (interactive) {
      container.addEventListener("pointermove", onMove, { passive: true });
      container.addEventListener("pointerdown", onDown, { passive: true });
      container.addEventListener("pointerleave", onLeave);
      window.addEventListener("blur", onLeave);
    }
    window.addEventListener("scroll", updateBounds, { passive: true });
    window.addEventListener("resize", resize, { passive: true });

    addDisposer(() => container.removeEventListener("pointermove", onMove));
    addDisposer(() => container.removeEventListener("pointerdown", onDown));
    addDisposer(() => container.removeEventListener("pointerleave", onLeave));
    addDisposer(() => window.removeEventListener("blur", onLeave));
    addDisposer(() => window.removeEventListener("scroll", updateBounds));
    addDisposer(() => window.removeEventListener("resize", resize));

    // ---------- loop ----------
    let raf = 0;
    let last = performance.now();
    let time = 0;
    let announced = false;
    let visible = true;

    const announceReady = () => {
      if (announced || disposed) return;
      announced = true;
      options.onReady?.();
    };

    const tick = (now: number) => {
      raf = 0;
      if (disposed || signal?.aborted || !visible) return;
      raf = requestAnimationFrame(tick);
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      time += dt;

      // Live params are read straight from the mutable ref: no React state or remount.
      const params = options.getParams();
      applyAsciiSkyControls(config, params);

      if (params.glyphSize !== lastGlyphSize) {
        const previousAtlas = atlas;
        atlas = buildGlyphAtlas(
          config.ascii.ramp,
          family,
          config.ascii.fontWeight,
          config.ascii.cellHeight,
        );
        previousAtlas.texture.dispose();
        compositeMat.uniforms.uAtlas.value = atlas.texture;
        compositeMat.uniforms.uGlyphs.value = atlas.count;
        lastGlyphSize = params.glyphSize;
        updateCellUniforms();
      }

      if (sim.clouds.length !== config.clouds.count) {
        sim.setCount(config.clouds.count);
        fieldMat.uniforms.uCount.value = sim.clouds.length;
      }

      sim.update(dt, pointer.x, pointer.y, pointer.active);
      sim.write(cloudVecs);
      sim.writeSeeds(seedVecs);

      fieldMat.uniforms.uTime.value = time;
      fieldMat.uniforms.uPointer.value.set(
        pointer.active ? pointer.x : -9999,
        pointer.active ? pointer.y : -9999,
      );
      fieldMat.uniforms.uPointerPower.value =
        sim.power * pointerTurbulenceScale(params);
      fieldMat.uniforms.uErosion.value = config.clouds.edgeErosion;
      compositeMat.uniforms.uTime.value = time;
      compositeMat.uniforms.uCloudFill.value = config.ascii.cloudFill;

      renderer.setRenderTarget(fieldTarget);
      renderer.render(fieldScene, orthoCam);
      renderer.setRenderTarget(null);
      renderer.clear();
      renderer.render(skyScene, orthoCam);

      announceReady();
    };

    const start = () => {
      if (disposed || raf || !visible || signal?.aborted) return;
      last = performance.now();
      raf = requestAnimationFrame(tick);
    };
    stopLoop = () => {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    };
    addDisposer(() => stopLoop());

    // Stop scheduling frames entirely while the sky is scrolled out of view.
    const io = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        if (visible) start();
        else stopLoop();
      },
      { threshold: 0 },
    );
    io.observe(container);
    addDisposer(() => io.disconnect());

    container.appendChild(renderer.domElement);
    start();
    announceReady();

    return { dispose };
  } catch (err) {
    dispose();
    throw err;
  }
}
