"use client";

import { useCallback, useMemo, useState } from "react";
import PixelDivider from "./PixelDivider";

const PALETTES = [
  {
    name: "Violet",
    from: "#5e16eb",
    to: "#f2f4f7",
    edge: ["#9b7bff", "#35d4f4", "#ff70b0", "#ffc42e"],
  },
  {
    name: "Mono",
    from: "#0a0b0d",
    to: "#f2f4f7",
    edge: ["#ffffff", "#b8b8b8", "#5a5a5a", "#efefef"],
  },
  {
    name: "Ember",
    from: "#ff6b5e",
    to: "#120a08",
    edge: ["#ff8c42", "#ffc42e", "#ff70b0", "#fff0e6"],
  },
  {
    name: "Ocean",
    from: "#062a4a",
    to: "#c9f0ff",
    edge: ["#35d4f4", "#3ddc97", "#9b7bff", "#ffffff"],
  },
] as const;

const DEFAULT_EDGE = ["#9b7bff", "#35d4f4", "#ff70b0", "#ffc42e"];
const GLYPHS = "<>/\\[]{}#%&@*";

function Slider({
  label,
  value,
  min,
  max,
  step = 1,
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
    <label className="flex flex-col gap-2">
      <span className="flex justify-between">
        <span className="text-sm font-medium text-zinc-200">{label}</span>
        <span className="text-sm font-medium text-zinc-200">
          {display ? display(value) : value}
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

function ColorRow({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-3 text-sm text-zinc-200">
      <span className="font-medium">{label}</span>
      <span className="flex items-center gap-2">
        <span className="font-mono text-xs uppercase text-zinc-400">
          {value}
        </span>
        <input
          type="color"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="h-7 w-7 cursor-pointer rounded border border-white/20 bg-transparent p-0"
        />
      </span>
    </label>
  );
}

export default function PixelDividerDemo() {
  const [isOpen, setIsOpen] = useState(true);
  const [presetIndex, setPresetIndex] = useState<number | null>(0);
  const [from, setFrom] = useState<string>(PALETTES[0].from);
  const [to, setTo] = useState<string>(PALETTES[0].to);
  const [speed, setSpeed] = useState(1);
  const [cell, setCell] = useState(40);
  const [range, setRange] = useState(140);
  const [swipe, setSwipe] = useState(0.45);
  const [jagged, setJagged] = useState(0.2);
  const [scatter, setScatter] = useState(0.45);
  const [drift, setDrift] = useState(2);
  const [showGlyphs, setShowGlyphs] = useState(false);
  const [hasScrolled, setHasScrolled] = useState(false);

  const palette = useMemo(
    () => (presetIndex === null ? DEFAULT_EDGE : PALETTES[presetIndex].edge),
    [presetIndex],
  );

  const applyPreset = (index: number) => {
    const preset = PALETTES[index];
    setPresetIndex(index);
    setFrom(preset.from);
    setTo(preset.to);
  };

  const updateFrom = (value: string) => {
    setFrom(value);
    setPresetIndex(null);
  };

  const updateTo = (value: string) => {
    setTo(value);
    setPresetIndex(null);
  };

  // Keep the callback stable so scroll progress never re-initialises the canvas.
  const handleProgress = useCallback((progress: number) => {
    setHasScrolled((previous) => {
      if (previous || progress <= 0.01) return previous;
      return true;
    });
  }, []);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0a0a0a]">
      <PixelDivider
        from={from}
        to={to}
        palette={palette}
        cell={cell}
        range={range}
        swipe={swipe}
        jagged={jagged}
        scatter={scatter}
        drift={drift}
        smoothing={700 / speed}
        glyphs={showGlyphs ? GLYPHS : ""}
        glyphColor="rgba(10,10,10,0.35)"
        onProgress={handleProgress}
      />

      {/* Scroll hint */}
      <div
        aria-hidden={hasScrolled}
        className={`pointer-events-none absolute inset-x-0 top-5 z-20 flex justify-center transition-all duration-500 ${
          hasScrolled ? "-translate-y-2 opacity-0" : "translate-y-0 opacity-100"
        }`}
      >
        <div className="flex items-center gap-2 rounded-full border border-black/10 bg-white/75 px-4 py-2 text-xs font-medium text-black/70 shadow-lg backdrop-blur-md">
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.8}
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-4 w-4 animate-bounce"
          >
            <path d="M12 5v14" />
            <path d="m19 12-7 7-7-7" />
          </svg>
          Scroll to sweep the divider
        </div>
      </div>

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
                Pixel Divider
              </h2>
              <p className="mt-1 text-[11px] text-zinc-400">
                Tune the wipe and colour palette.
              </p>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium text-zinc-200">
                Colour variation
              </span>
              <div className="grid grid-cols-2 gap-2">
                {PALETTES.map((preset, index) => (
                  <button
                    key={preset.name}
                    type="button"
                    aria-pressed={presetIndex === index}
                    onClick={() => applyPreset(index)}
                    className={`flex cursor-pointer items-center gap-2 rounded border px-2 py-1.5 text-xs transition-colors ${
                      presetIndex === index
                        ? "border-white bg-white/15 text-white"
                        : "border-white/15 text-zinc-300 hover:border-white/40 hover:text-white"
                    }`}
                  >
                    <span className="flex -space-x-1">
                      <span
                        className="h-4 w-4 rounded-full border border-black/20"
                        style={{ backgroundColor: preset.from }}
                      />
                      <span
                        className="h-4 w-4 rounded-full border border-black/20"
                        style={{ backgroundColor: preset.to }}
                      />
                    </span>
                    {preset.name}
                  </button>
                ))}
              </div>
            </div>

            <ColorRow label="Start colour" value={from} onChange={updateFrom} />
            <ColorRow label="End colour" value={to} onChange={updateTo} />

            <Slider
              label="Speed"
              value={speed}
              min={0.3}
              max={3}
              step={0.1}
              display={(value) => `${value.toFixed(1)}×`}
              onChange={setSpeed}
            />
            <Slider
              label="Cell size"
              value={cell}
              min={12}
              max={72}
              onChange={setCell}
            />
            <Slider
              label="Scroll distance"
              value={range}
              min={60}
              max={240}
              step={10}
              display={(value) => `${value}vh`}
              onChange={setRange}
            />
            <Slider
              label="Swipe"
              value={swipe}
              min={0}
              max={1}
              step={0.05}
              display={(value) => value.toFixed(2)}
              onChange={setSwipe}
            />
            <Slider
              label="Jagged edge"
              value={jagged}
              min={0}
              max={0.8}
              step={0.05}
              display={(value) => value.toFixed(2)}
              onChange={setJagged}
            />
            <Slider
              label="Scatter"
              value={scatter}
              min={0}
              max={1}
              step={0.05}
              display={(value) => value.toFixed(2)}
              onChange={setScatter}
            />
            <Slider
              label="Drift"
              value={drift}
              min={0}
              max={8}
              onChange={setDrift}
            />

            <label className="flex cursor-pointer items-center justify-between text-sm text-zinc-200">
              <span className="font-medium">Glitch glyphs</span>
              <input
                type="checkbox"
                checked={showGlyphs}
                onChange={(event) => setShowGlyphs(event.target.checked)}
                className="h-4 w-4 cursor-pointer accent-violet-500"
              />
            </label>
          </div>

          {/* Bottom-Left Gear Trigger */}
          <button
            type="button"
            onClick={() => setIsOpen((prev) => !prev)}
            aria-expanded={isOpen}
            aria-label={
              isOpen
                ? "Collapse pixel divider controls"
                : "Expand pixel divider controls"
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
