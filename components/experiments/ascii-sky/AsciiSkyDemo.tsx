"use client";

import { useRef, useState } from "react";
import AsciiSky, { type AsciiSkyHandle } from "./AsciiSky";
import {
  ASCII_SKY_CONTROLS,
  type AsciiSkyControlDefinition,
  type AsciiSkyControlKey,
} from "./config";

function formatValue(definition: AsciiSkyControlDefinition, value: number) {
  const decimals =
    definition.step >= 1
      ? 0
      : (String(definition.step).split(".")[1]?.length ?? 2);
  return value.toFixed(decimals);
}

export default function AsciiSkyDemo() {
  const skyRef = useRef<AsciiSkyHandle>(null);
  const readoutRefs = useRef<
    Partial<Record<AsciiSkyControlKey, HTMLSpanElement | null>>
  >({});
  const [isOpen, setIsOpen] = useState(true);
  // Sliders stay uncontrolled: only the readout text is touched, so no React
  // re-render can remount the canvas or reset cloud positions.
  const applyParam = (key: AsciiSkyControlKey, value: number) => {
    skyRef.current?.setParam(key, value);
    const live = skyRef.current?.getConfig()[key];
    const readout = readoutRefs.current[key];
    if (readout !== null && readout !== undefined && live !== undefined) {
      const definition = ASCII_SKY_CONTROLS.find((item) => item.key === key);
      if (definition) readout.textContent = formatValue(definition, live);
    }
  };

  return (
    <div className="relative h-screen w-full bg-[#0a0a0a] overflow-hidden">
      <AsciiSky ref={skyRef} />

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
            <h2 className="text-white text-base font-semibold tracking-wide border-b border-white/10 pb-2">
              Sky Controls
            </h2>

            {ASCII_SKY_CONTROLS.map((definition) => (
              <div key={definition.key} className="flex flex-col gap-2">
                <div className="flex justify-between">
                  <label
                    htmlFor={`ascii-sky-${definition.key}`}
                    className="text-zinc-200 text-sm font-medium"
                  >
                    {definition.label}
                  </label>
                  <span
                    ref={(element) => {
                      readoutRefs.current[definition.key] = element;
                    }}
                    className="text-zinc-200 text-sm font-medium"
                  >
                    {formatValue(definition, definition.defaultValue)}
                  </span>
                </div>
                <input
                  id={`ascii-sky-${definition.key}`}
                  type="range"
                  min={definition.min}
                  max={definition.max}
                  step={definition.step}
                  defaultValue={definition.defaultValue}
                  tabIndex={isOpen ? 0 : -1}
                  onChange={(event) =>
                    applyParam(definition.key, Number(event.target.value))
                  }
                  className="w-full accent-violet-500 cursor-pointer"
                />
              </div>
            ))}
          </div>

          {/* Bottom-Left Gear Trigger */}
          <button
            type="button"
            onClick={() => setIsOpen((prev) => !prev)}
            aria-expanded={isOpen}
            aria-label={
              isOpen ? "Collapse sky controls" : "Expand sky controls"
            }
            className={`pointer-events-auto absolute bottom-0 left-0 flex h-9 w-9 cursor-pointer items-center justify-center text-zinc-200 transition-all duration-300 hover:text-white sm:h-10 sm:w-10 ${
              isOpen
                ? "rounded-bl-lg rounded-tr-lg border-t border-r border-white/15 bg-white/5 hover:bg-white/15"
                : "rounded-lg bg-white/10 backdrop-blur-lg border border-white/20 shadow-2xl hover:bg-white/15"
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
              className={`w-4 h-4 transition-transform duration-300 ${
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
