"use client";

import { useRef, useState } from "react";
import SvgScene, { type SvgSceneHandle } from "./SvgScene";

const PRESETS = [
  {
    name: "Star",
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path fill="#ffc42e" d="M50 4 61 37 96 37 68 58 79 92 50 70 21 92 32 58 4 37 39 37Z"/></svg>`,
  },
  {
    name: "Heart",
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path fill="#ff4d6d" d="M50 90C20 68 6 51 6 32 6 16 18 7 32 7c9 0 15 5 18 12 3-7 9-12 18-12 14 0 26 9 26 25 0 19-14 36-44 58Z"/></svg>`,
  },
  {
    name: "Bolt",
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path fill="#ffd60a" d="M56 3 16 55h25l-7 42 50-58H57Z"/></svg>`,
  },
  {
    name: "Ring",
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path fill="#35d4f4" d="M50 4a46 46 0 1 0 0 92 46 46 0 0 0 0-92Zm0 18a28 28 0 1 1 0 56 28 28 0 0 1 0-56Z"/></svg>`,
  },
] as const;

const INITIAL = {
  depth: 0.35,
  bevel: 0.06,
  metalness: 0.15,
  roughness: 0.22,
  spin: 0.35,
};

function Slider({
  label,
  value,
  min,
  max,
  step = 0.01,
  display,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  display?: (value: number) => string;
  onChange: (value: number) => void;
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="flex justify-between">
        <span className="text-sm font-medium text-zinc-200">{label}</span>
        <span className="font-mono text-xs text-zinc-300">
          {display ? display(value) : value.toFixed(2)}
        </span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="w-full cursor-pointer accent-violet-500"
      />
    </label>
  );
}

export default function SvgTo3D() {
  const sceneRef = useRef<SvgSceneHandle>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [isOpen, setIsOpen] = useState(true);
  const [activePreset, setActivePreset] = useState<number | null>(0);
  const [fileName, setFileName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  const [depth, setDepth] = useState(INITIAL.depth);
  const [bevel, setBevel] = useState(INITIAL.bevel);
  const [metalness, setMetalness] = useState(INITIAL.metalness);
  const [roughness, setRoughness] = useState(INITIAL.roughness);
  const [spin, setSpin] = useState(INITIAL.spin);
  const [wireframe, setWireframe] = useState(false);

  const choosePreset = (index: number) => {
    setActivePreset(index);
    setFileName(null);
    setError(null);
    sceneRef.current?.loadSvg(PRESETS[index].svg);
  };

  const ingestFile = async (file: File) => {
    if (!/\.svg$/i.test(file.name)) {
      setError("Please choose an .svg file.");
      return;
    }
    const text = await file.text();
    if (!text.includes("<svg")) {
      setError("That file does not look like an SVG.");
      return;
    }
    setError(null);
    setActivePreset(null);
    setFileName(file.name);
    sceneRef.current?.loadSvg(text);
  };

  return (
    <div
      role="application"
      aria-label="SVG to 3D canvas. Drag to orbit, scroll to zoom, or drop an SVG file."
      className="relative h-full w-full overflow-hidden bg-[#0b0b10]"
      onDragEnter={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragOver={(event) => event.preventDefault()}
      onDragLeave={() => setDragging(false)}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        const file = event.dataTransfer.files[0];
        if (file) void ingestFile(file);
      }}
    >
      <SvgScene
        ref={sceneRef}
        initialSvg={PRESETS[0].svg}
        initialDepth={INITIAL.depth}
        initialBevel={INITIAL.bevel}
        initialMetalness={INITIAL.metalness}
        initialRoughness={INITIAL.roughness}
        initialSpin={INITIAL.spin}
      />

      {/* interaction hint */}
      <div className="pointer-events-none absolute inset-x-0 top-5 z-20 flex justify-center px-4">
        <div className="flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-2 text-xs font-medium text-white/75 backdrop-blur-md">
          <span aria-hidden>↻</span>
          Drag to orbit · Scroll to zoom · Drop an SVG to extrude
        </div>
      </div>

      {/* drop target overlay */}
      {dragging && (
        <div className="pointer-events-none absolute inset-4 z-30 flex items-center justify-center rounded-2xl border-2 border-dashed border-violet-400/70 bg-violet-500/10 backdrop-blur-sm">
          <p className="rounded-full bg-black/60 px-5 py-2.5 text-sm font-medium text-violet-100">
            Drop SVG to turn it into 3D
          </p>
        </div>
      )}

      <div className="pointer-events-none absolute bottom-16 left-3 z-20 sm:left-4">
        <div className="relative">
          {/* Collapsible Panel — expands & collapses from bottom-left */}
          <div
            aria-hidden={!isOpen}
            className={`flex max-h-[75dvh] w-[min(17rem,calc(100vw-1.5rem))] origin-bottom-left flex-col gap-2.5 overflow-y-auto rounded-lg border border-white/20 bg-black/55 p-3 pb-10 shadow-2xl backdrop-blur-lg [scrollbar-width:none] [&::-webkit-scrollbar]:hidden transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              isOpen
                ? "pointer-events-auto scale-100 opacity-100"
                : "pointer-events-none scale-[0.15] opacity-0"
            }`}
          >
            <div className="border-b border-white/10 pb-2">
              <h2 className="text-base font-semibold tracking-wide text-white">
                SVG to 3D
              </h2>
              <p className="mt-1 text-[11px] text-zinc-400">
                The SVG's own fills drive the model colours.
              </p>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium text-zinc-200">Shapes</span>
              <div className="grid grid-cols-2 gap-2">
                {PRESETS.map((preset, index) => (
                  <button
                    key={preset.name}
                    type="button"
                    aria-pressed={activePreset === index}
                    onClick={() => choosePreset(index)}
                    className={`cursor-pointer rounded border px-2 py-1.5 text-xs transition-colors ${
                      activePreset === index
                        ? "border-white bg-white/15 text-white"
                        : "border-white/15 text-zinc-300 hover:border-white/40 hover:text-white"
                    }`}
                  >
                    {preset.name}
                  </button>
                ))}
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept=".svg,image/svg+xml"
                className="sr-only"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void ingestFile(file);
                  event.target.value = "";
                }}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="mt-1 flex cursor-pointer items-center justify-center gap-2 rounded border border-white/15 px-2 py-1.5 text-xs text-zinc-300 transition-colors hover:border-white/40 hover:text-white"
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={1.7}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-3.5 w-3.5"
                >
                  <path d="M12 16V4" />
                  <path d="m7 9 5-5 5 5" />
                  <path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" />
                </svg>
                Upload SVG
              </button>
              {fileName && (
                <p className="truncate font-mono text-[11px] text-zinc-400">
                  {fileName}
                </p>
              )}
              {error && <p className="text-[11px] text-red-400">{error}</p>}
            </div>

            <Slider
              label="Extrude depth"
              value={depth}
              min={0}
              max={1}
              onChange={(value) => {
                setDepth(value);
                sceneRef.current?.setDepth(value);
              }}
            />
            <Slider
              label="Bevel"
              value={bevel}
              min={0}
              max={1}
              onChange={(value) => {
                setBevel(value);
                sceneRef.current?.setBevel(value);
              }}
            />
            <Slider
              label="Spin speed"
              value={spin}
              min={0}
              max={2}
              onChange={(value) => {
                setSpin(value);
                sceneRef.current?.setSpin(value);
              }}
            />
            <Slider
              label="Metalness"
              value={metalness}
              min={0}
              max={1}
              onChange={(value) => {
                setMetalness(value);
                sceneRef.current?.setMetalness(value);
              }}
            />
            <Slider
              label="Roughness"
              value={roughness}
              min={0}
              max={1}
              onChange={(value) => {
                setRoughness(value);
                sceneRef.current?.setRoughness(value);
              }}
            />

            <div className="flex items-center justify-between gap-3 text-sm text-zinc-200">
              <span className="font-medium">Colour</span>
              <span className="text-[11px] text-zinc-400">From SVG</span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <label className="flex cursor-pointer items-center gap-2 text-sm text-zinc-200">
                <input
                  type="checkbox"
                  checked={wireframe}
                  onChange={(event) => {
                    setWireframe(event.target.checked);
                    sceneRef.current?.setWireframe(event.target.checked);
                  }}
                  className="h-4 w-4 cursor-pointer accent-violet-500"
                />
                Wireframe
              </label>
              <button
                type="button"
                onClick={() => sceneRef.current?.resetView()}
                className="cursor-pointer rounded border border-white/15 px-2 py-1 text-xs text-zinc-300 transition-colors hover:border-white/40 hover:text-white"
              >
                Reset view
              </button>
            </div>
          </div>

          {/* Bottom-Left Gear Trigger */}
          <button
            type="button"
            onClick={() => setIsOpen((prev) => !prev)}
            aria-expanded={isOpen}
            aria-label={
              isOpen
                ? "Collapse SVG to 3D controls"
                : "Expand SVG to 3D controls"
            }
            className={`pointer-events-auto absolute bottom-0 left-0 flex h-9 w-9 cursor-pointer items-center justify-center text-zinc-200 transition-all duration-300 hover:text-white sm:h-10 sm:w-10 ${
              isOpen
                ? "rounded-bl-lg rounded-tr-lg border-t border-r border-white/15 bg-white/5 hover:bg-white/15"
                : "rounded-lg border border-white/20 bg-white/10 shadow-2xl backdrop-blur-lg hover:bg-white/15"
            }`}
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.75}
              strokeLinecap="round"
              strokeLinejoin="round"
              className={`h-4 w-4 transition-transform duration-300 ${
                isOpen ? "rotate-90" : "rotate-0"
              }`}
            >
              <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}
