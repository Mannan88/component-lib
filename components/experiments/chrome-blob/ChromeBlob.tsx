"use client";

import { useRef, useState } from "react";
import ChromeNoiseSphere, {
  type ChromeNoiseSphereHandle,
} from "./ChromeNoiseSphere";

export default function ChromeNoiseSphereDemo() {
  const sphereRef = useRef<ChromeNoiseSphereHandle>(null);

  const [isOpen, setIsOpen] = useState(true);
  const [amplitude, setAmplitude] = useState(0.15);
  const [metalness, setMetalness] = useState(1);
  const [roughness, setRoughness] = useState(0.15);
  const [iridescence, setIridescence] = useState(0.6);

  const controls = [
    {
      key: "amplitude",
      label: "Amplitude",
      min: 0,
      max: 0.5,
      step: 0.01,
      value: amplitude,
      onChange: (value: number) => {
        setAmplitude(value);
        sphereRef.current?.setAmplitude(value);
      },
    },
    {
      key: "metalness",
      label: "Metalness",
      min: 0,
      max: 1,
      step: 0.01,
      value: metalness,
      onChange: (value: number) => {
        setMetalness(value);
        sphereRef.current?.setMetalness(value);
      },
    },
    {
      key: "roughness",
      label: "Roughness",
      min: 0,
      max: 1,
      step: 0.01,
      value: roughness,
      onChange: (value: number) => {
        setRoughness(value);
        sphereRef.current?.setRoughness(value);
      },
    },
    {
      key: "iridescence",
      label: "Iridescence",
      min: 0,
      max: 2,
      step: 0.01,
      value: iridescence,
      onChange: (value: number) => {
        setIridescence(value);
        sphereRef.current?.setIridescence(value);
      },
    },
  ];

  return (
    <div className="relative h-screen w-full overflow-hidden bg-[#0a0a0a]">
      <ChromeNoiseSphere ref={sphereRef} initialAmplitude={0.15} />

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
              Material Controls
            </h2>

            {controls.map((control) => (
              <div key={control.key} className="flex flex-col gap-2">
                <div className="flex justify-between">
                  <label
                    htmlFor={`chrome-sphere-${control.key}`}
                    className="text-sm font-medium text-zinc-200"
                  >
                    {control.label}
                  </label>
                  <span className="text-sm font-medium text-zinc-200">
                    {control.value.toFixed(2)}
                  </span>
                </div>
                <input
                  id={`chrome-sphere-${control.key}`}
                  type="range"
                  min={control.min}
                  max={control.max}
                  step={control.step}
                  value={control.value}
                  tabIndex={isOpen ? 0 : -1}
                  onChange={(event) =>
                    control.onChange(Number(event.target.value))
                  }
                  className="w-full cursor-pointer accent-violet-500"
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
              isOpen ? "Collapse material controls" : "Expand material controls"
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
