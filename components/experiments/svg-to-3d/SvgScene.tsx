"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import * as THREE from "three";
import {
  OrbitControls,
  RoomEnvironment,
  SVGLoader,
} from "three/examples/jsm/Addons.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export type SvgSceneHandle = {
  /** Replace the current artwork with a new SVG document. */
  loadSvg: (svg: string) => void;
  setDepth: (value: number) => void;
  setBevel: (value: number) => void;
  setMetalness: (value: number) => void;
  setRoughness: (value: number) => void;
  setWireframe: (value: boolean) => void;
  setSpin: (value: number) => void;
  resetView: () => void;
};

type SvgSceneProps = {
  initialSvg: string;
  initialDepth?: number;
  initialBevel?: number;
  initialMetalness?: number;
  initialRoughness?: number;
  initialWireframe?: boolean;
  initialSpin?: number;
};

/** Longest side of the model in world units. */
const MODEL_EXTENT = 6;

type Materials = {
  chrome: THREE.MeshPhysicalMaterial;
  color: THREE.MeshPhysicalMaterial;
};

/**
 * Neutral fills (black / white / grey) become polished chrome, exactly like the
 * gdgc-web hero logo. Saturated fills keep the colours authored in the SVG.
 */
function isNeutral(color: THREE.Color) {
  const hsl = { h: 0, s: 0, l: 0 };
  color.getHSL(hsl);
  return hsl.s < 0.18;
}

/**
 * Turn the parsed SVG into a single centred, uniformly scaled model.
 *
 * Every path keeps its own fill: the colour is baked into per-vertex colours so
 * the whole drawing shares one draw call per material instead of one mesh per
 * path. Returns null when the document contains no fillable shapes.
 */
function buildModel(
  svg: string,
  depth: number,
  bevel: number,
  materials: Materials,
): THREE.Group | null {
  let parsed: ReturnType<SVGLoader["parse"]>;
  try {
    parsed = new SVGLoader().parse(svg);
  } catch {
    return null;
  }

  type Job = { shape: THREE.Shape; color: THREE.Color };
  const jobs: Job[] = [];

  for (const path of parsed.paths) {
    const style = path.userData?.style as { fill?: string } | undefined;
    const fill = style?.fill ?? "#000000";
    if (!fill || fill === "none" || fill === "transparent") continue;

    // Gradient references can't be sampled here; fall back to the loader colour.
    let color = path.color.clone();
    if (!fill.startsWith("url(")) {
      try {
        color = new THREE.Color(fill);
      } catch {
        // Keep the loader colour for named/unsupported values.
      }
    }

    let shapes: THREE.Shape[] = [];
    try {
      shapes = SVGLoader.createShapes(path);
    } catch {
      // Skip malformed sub-paths instead of failing the whole document.
      continue;
    }
    for (const shape of shapes) jobs.push({ shape, color });
  }
  if (jobs.length === 0) return null;

  // Measure the flat artwork so depth and bevel scale with the drawing.
  const bounds = new THREE.Box2();
  for (const { shape } of jobs) {
    for (const p of shape.getPoints(24)) bounds.expandByPoint(p);
  }
  const size2 = bounds.getSize(new THREE.Vector2());
  const maxDimension = Math.max(size2.x, size2.y, 1e-3);
  const center = bounds.getCenter(new THREE.Vector2());

  const depthUnits = maxDimension * (0.06 + depth * 0.55);
  const bevelUnits = maxDimension * bevel * 0.05;

  const settings: THREE.ExtrudeGeometryOptions = {
    depth: depthUnits,
    steps: 1,
    curveSegments: 24,
    bevelEnabled: bevelUnits > 1e-4,
    bevelThickness: bevelUnits,
    bevelSize: bevelUnits,
    bevelSegments: 2,
  };

  const chromeGeometries: THREE.BufferGeometry[] = [];
  const colourGeometries: THREE.BufferGeometry[] = [];

  for (const { shape, color } of jobs) {
    try {
      const geometry = new THREE.ExtrudeGeometry(shape, settings);
      geometry.computeVertexNormals();

      // Bake the SVG fill into vertex colours.
      const count = geometry.attributes.position.count;
      const rgb = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        rgb[i * 3] = color.r;
        rgb[i * 3 + 1] = color.g;
        rgb[i * 3 + 2] = color.b;
      }
      geometry.setAttribute("color", new THREE.BufferAttribute(rgb, 3));

      // Centre the drawing on both axes; put the extrusion mid-way through Z.
      geometry.translate(-center.x, -center.y, -depthUnits / 2);

      (isNeutral(color) ? chromeGeometries : colourGeometries).push(geometry);
    } catch {
      // Ignore shapes that cannot be extruded.
    }
  }

  const chromeGeometry = chromeGeometries.length
    ? mergeGeometries(chromeGeometries, false)
    : null;
  const colourGeometry = colourGeometries.length
    ? mergeGeometries(colourGeometries, false)
    : null;

  // The individual geometries are now owned by the merged buffers.
  for (const geometry of chromeGeometries) geometry.dispose();
  for (const geometry of colourGeometries) geometry.dispose();

  const group = new THREE.Group();
  if (chromeGeometry)
    group.add(new THREE.Mesh(chromeGeometry, materials.chrome));
  if (colourGeometry)
    group.add(new THREE.Mesh(colourGeometry, materials.color));
  if (group.children.length === 0) return null;

  // SVG coordinates grow downwards; flip so the artwork stands upright.
  group.scale.y = -1;
  group.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(group);
  const size = box.getSize(new THREE.Vector3());
  const boxCenter = box.getCenter(new THREE.Vector3());
  const scale = MODEL_EXTENT / Math.max(size.x, size.y, 1e-6);

  group.scale.multiplyScalar(scale);
  group.position.set(
    -boxCenter.x * scale,
    -boxCenter.y * scale,
    -boxCenter.z * scale,
  );

  return group;
}

function disposeGroup(group: THREE.Object3D) {
  group.traverse((child) => {
    if (child instanceof THREE.Mesh) child.geometry.dispose();
  });
  group.clear();
}

const SvgScene = forwardRef<SvgSceneHandle, SvgSceneProps>(function SvgScene(
  {
    initialSvg,
    initialDepth = 0.35,
    initialBevel = 0.06,
    initialMetalness = 0.15,
    initialRoughness = 0.22,
    initialWireframe = false,
    initialSpin = 0.35,
  },
  ref,
) {
  const containerRef = useRef<HTMLDivElement>(null);

  const svgRef = useRef(initialSvg);
  const depthRef = useRef(initialDepth);
  const bevelRef = useRef(initialBevel);
  const spinRef = useRef(initialSpin);
  const rebuildRef = useRef(true);
  const resetRef = useRef(false);

  const materialsRef = useRef<Materials | null>(null);

  useImperativeHandle(ref, () => ({
    loadSvg: (svg: string) => {
      svgRef.current = svg;
      rebuildRef.current = true;
    },
    setDepth: (value: number) => {
      depthRef.current = value;
      rebuildRef.current = true;
    },
    setBevel: (value: number) => {
      bevelRef.current = value;
      rebuildRef.current = true;
    },
    setMetalness: (value: number) => {
      if (materialsRef.current) {
        materialsRef.current.color.metalness = value;
      }
    },
    setRoughness: (value: number) => {
      if (materialsRef.current) {
        materialsRef.current.color.roughness = value;
      }
    },
    setWireframe: (value: boolean) => {
      if (!materialsRef.current) return;
      materialsRef.current.chrome.wireframe = value;
      materialsRef.current.color.wireframe = value;
    },
    setSpin: (value: number) => {
      spinRef.current = value;
    },
    resetView: () => {
      resetRef.current = true;
    },
  }));

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#0b0b10");

    const camera = new THREE.PerspectiveCamera(
      42,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      200,
    );

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.domElement.style.display = "block";
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    container.appendChild(renderer.domElement);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envRenderTarget = pmremGenerator.fromScene(
      new RoomEnvironment(),
      0.04,
    );
    scene.environment = envRenderTarget.texture;
    scene.environmentIntensity = 0.9;

    const hemi = new THREE.HemisphereLight(0xffffff, 0x12121c, 1.4);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xffffff, 2.4);
    key.position.set(5, 7, 9);
    scene.add(key);

    const rim = new THREE.DirectionalLight(0x8a6bff, 1.6);
    rim.position.set(-7, -4, -5);
    scene.add(rim);

    const materials: Materials = {
      chrome: new THREE.MeshPhysicalMaterial({
        color: "#ffffff",
        metalness: 1,
        roughness: 0.05,
        clearcoat: 1,
        clearcoatRoughness: 0.04,
        envMapIntensity: 1.6,
        side: THREE.DoubleSide,
      }),
      color: new THREE.MeshPhysicalMaterial({
        vertexColors: true,
        metalness: initialMetalness,
        roughness: initialRoughness,
        clearcoat: 1,
        clearcoatRoughness: 0.08,
        envMapIntensity: 1.1,
        wireframe: initialWireframe,
        side: THREE.DoubleSide,
      }),
    };
    materialsRef.current = materials;

    const pivot = new THREE.Group();
    scene.add(pivot);

    let model: THREE.Group | null = null;

    const rebuildModel = () => {
      if (model) {
        pivot.remove(model);
        disposeGroup(model);
      }
      model = buildModel(
        svgRef.current,
        depthRef.current,
        bevelRef.current,
        materials,
      );
      if (model) pivot.add(model);
    };
    const home = new THREE.Vector3(0, 0.4, 11);
    const resetView = () => {
      pivot.rotation.set(0, 0, 0);
      camera.position.copy(home);
      controls.target.set(0, 0, 0);
      controls.update();
    };
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.minDistance = 4;
    controls.maxDistance = 26;
    resetView();

    const resize = () => {
      const width = container.clientWidth;
      const height = container.clientHeight;
      if (!width || !height) return;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(container);
    resize();

    let animationId = 0;
    let lastTime = performance.now();

    const animate = (time: number) => {
      animationId = requestAnimationFrame(animate);
      const delta = Math.min((time - lastTime) / 1000, 0.05);
      lastTime = time;

      if (rebuildRef.current) {
        rebuildRef.current = false;
        rebuildModel();
      }
      if (resetRef.current) {
        resetRef.current = false;
        resetView();
      }

      pivot.rotation.y += delta * spinRef.current;

      controls.update();
      renderer.render(scene, camera);
    };
    animationId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(animationId);
      resizeObserver.disconnect();
      if (model) disposeGroup(model);
      materials.chrome.dispose();
      materials.color.dispose();
      envRenderTarget.texture.dispose();
      pmremGenerator.dispose();
      renderer.dispose();
      renderer.domElement.remove();
      controls.dispose();
      materialsRef.current = null;
    };
  }, [initialMetalness, initialRoughness, initialWireframe]);

  return <div ref={containerRef} className="h-full w-full" />;
});

export default SvgScene;
