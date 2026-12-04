"use client";

import { type ChangeEvent, useEffect, useState } from "react";
import SketchTrail, { MAX_TRAIL_POINTS } from "./SketchTrailComponent";
import { CANVAS_BG } from "./theme";

const SAMPLES = [
  "https://picsum.photos/id/64/900/1200",
  "https://picsum.photos/id/1025/1200/900",
  "https://picsum.photos/id/237/1000/1000",
  "https://picsum.photos/id/1005/900/1200",
];

const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

function ColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);

  return (
    <label className="flex items-center justify-between gap-3 text-sm text-zinc-200">
      <span className="font-medium">{label}</span>
      <span className="flex items-center gap-2">
        <input
          type="color"
          value={HEX.test(value) && value.length === 7 ? value : "#000000"}
          onChange={(e) => onChange(e.target.value)}
          className="h-7 w-7 cursor-pointer rounded border border-white/20 bg-transparent p-0"
        />
        <input
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            if (HEX.test(e.target.value)) onChange(e.target.value);
          }}
          className="w-20 rounded border border-white/20 bg-white/5 px-2 py-1 font-mono text-xs text-white outline-none focus:border-white/50"
          spellCheck={false}
        />
      </span>
    </label>
  );
}

function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
}) {
  return (
    <label className="flex flex-col gap-2">
      <span className="flex justify-between">
        <span className="text-sm font-medium text-zinc-200">{label}</span>
        <span className="text-sm font-medium text-zinc-200">{value}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full cursor-pointer accent-violet-500"
      />
    </label>
  );
}

export default function Page() {
  const [src, setSrc] = useState(SAMPLES[0]);
  const [urlInput, setUrlInput] = useState("");
  const [objectUrl, setObjectUrl] = useState<string | null>(null);

  const [lineColor, setLineColor] = useState("#000000");
  const [paperColor, setPaperColor] = useState("#ffffff");
  const [trailWidth, setTrailWidth] = useState(140);
  const [trailLength, setTrailLength] = useState(40);
  const [lifespan, setLifespan] = useState(1200);
  const [taper, setTaper] = useState(0.6);
  const [sensitivity, setSensitivity] = useState(2.2);
  const [detail, setDetail] = useState(1);
  const [isOpen, setIsOpen] = useState(true);

  // free blob URLs
  useEffect(() => {
    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [objectUrl]);

  const onFile = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const url = URL.createObjectURL(f);
    setObjectUrl(url);
    setSrc(url);
  };

  return (
    <main
      className="relative h-screen w-screen overflow-hidden bg-(--canvas-bg)"
      style={{ ["--canvas-bg" as string]: CANVAS_BG }}
    >
      <SketchTrail
        src={src}
        lineColor={lineColor}
        paperColor={paperColor}
        trailWidth={trailWidth}
        trailLength={trailLength}
        lifespan={lifespan}
        taper={taper}
        sensitivity={sensitivity}
        detail={detail}
        fit="contain"
      />

      <div className="pointer-events-none absolute bottom-16 left-3 z-20 sm:left-4">
        <div className="relative">
          {/* Collapsible Panel — expands & collapses from bottom-left */}
          <div
            aria-hidden={!isOpen}
            className={`flex max-h-[75dvh] w-[min(17rem,calc(100vw-1.5rem))] origin-bottom-left flex-col gap-2.5 overflow-y-auto rounded-lg border border-white/20 bg-white/10 p-3 pb-10 shadow-2xl backdrop-blur-lg [scrollbar-width:none] [&::-webkit-scrollbar]:hidden transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              isOpen
                ? "pointer-events-auto scale-100 opacity-100"
                : "pointer-events-none scale-[0.15] opacity-0"
            }`}
          >
            <h2 className="border-b border-white/10 pb-2 text-base font-semibold tracking-wide text-white">
              Sketch Trail Controls
            </h2>

            {/* image source */}
            <div className="space-y-2">
              <div className="flex flex-wrap gap-2">
                {SAMPLES.map((s, i) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSrc(s)}
                    className={`cursor-pointer rounded border px-2 py-1 text-xs transition-colors ${
                      src === s
                        ? "border-white bg-white text-black"
                        : "border-white/20 text-white/70 hover:border-white/50 hover:text-white"
                    }`}
                  >
                    Sample {i + 1}
                  </button>
                ))}
              </div>
              <input
                type="file"
                accept="image/*"
                onChange={onFile}
                className="block w-full text-xs text-white/70 file:mr-3 file:cursor-pointer file:rounded file:border-0 file:bg-white file:px-2 file:py-1 file:text-xs file:text-black"
              />
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (urlInput.trim()) setSrc(urlInput.trim());
                }}
                className="flex gap-2"
              >
                <input
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="Image URL or /public path"
                  className="min-w-0 flex-1 rounded border border-white/20 bg-white/5 px-2 py-1 text-xs text-white outline-none focus:border-white/50"
                />
                <button
                  type="submit"
                  className="cursor-pointer rounded bg-white px-2 text-xs text-black"
                >
                  Load
                </button>
              </form>
            </div>

            <ColorField
              label="Line colour"
              value={lineColor}
              onChange={setLineColor}
            />
            <ColorField
              label="Paper colour"
              value={paperColor}
              onChange={setPaperColor}
            />

            <Slider
              label="Trail width (px)"
              value={trailWidth}
              min={20}
              max={400}
              onChange={setTrailWidth}
            />
            <Slider
              label="Trail length (points)"
              value={trailLength}
              min={2}
              max={MAX_TRAIL_POINTS}
              onChange={setTrailLength}
            />
            <Slider
              label="Lifespan (ms)"
              value={lifespan}
              min={150}
              max={5000}
              step={50}
              onChange={setLifespan}
            />
            <Slider
              label="Taper"
              value={taper}
              min={0}
              max={1}
              step={0.05}
              onChange={setTaper}
            />
            <Slider
              label="Line sensitivity"
              value={sensitivity}
              min={0.5}
              max={6}
              step={0.1}
              onChange={setSensitivity}
            />
            <Slider
              label="Detail blur"
              value={detail}
              min={0}
              max={4}
              step={0.1}
              onChange={setDetail}
            />
          </div>

          {/* Bottom-Left Gear Trigger */}
          <button
            type="button"
            onClick={() => setIsOpen((prev) => !prev)}
            aria-expanded={isOpen}
            aria-label={
              isOpen
                ? "Collapse sketch trail controls"
                : "Expand sketch trail controls"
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
    </main>
  );
}
