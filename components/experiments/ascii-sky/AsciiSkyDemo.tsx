"use client";

import { useRef } from "react";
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

      <div className="absolute top-1/2 left-8 -translate-y-1/2 translate-x-1/2 w-72 p-4 rounded-lg bg-white/10 backdrop-blur-lg border border-white/20 shadow-2xl flex flex-col gap-4">
        <h2 className="text-white text-lg font-semibold tracking-wide border-b border-white/10 pb-2">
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
              onChange={(event) =>
                applyParam(definition.key, Number(event.target.value))
              }
              className="w-full accent-violet-500 cursor-pointer"
            />
          </div>
        ))}
      </div>
    </div>
  );
}
