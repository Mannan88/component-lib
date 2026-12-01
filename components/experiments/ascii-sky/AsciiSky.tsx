"use client";

import {
  type CSSProperties,
  forwardRef,
  type ReactNode,
  useEffect,
  useImperativeHandle,
  useRef,
} from "react";
import {
  ASCII_SKY_CONTROLS,
  type AsciiSkyControlKey,
  type AsciiSkyControlValues,
  clampControlValue,
  DEFAULT_CONTROL_VALUES,
  resolveAsciiSkyConfig,
} from "./config";
import type { AsciiSkyScene } from "./scene";

export type AsciiSkyHandle = {
  /** Clamps `value` to the schema bounds and applies it on the next frame. */
  setParam: (key: AsciiSkyControlKey, value: number) => void;
  /** Applies any subset of the six controls through `setParam`. */
  updateConfig: (partial: Partial<AsciiSkyControlValues>) => void;
  /** Fresh snapshot of the six live values. */
  getConfig: () => AsciiSkyControlValues;
  /** Restores all six schema defaults. */
  resetConfig: () => void;
};

export type AsciiSkyProps = {
  /** Font family used to bake glyphs. Defaults to the theme's mono font. */
  fontFamily?: string;
  /** Enable pointer fluff and click bursts. Defaults to true. */
  interactive?: boolean;
  className?: string;
  style?: CSSProperties;
  ariaLabel?: string;
  /** Content rendered above the sky, e.g. a hero title. */
  children?: ReactNode;
};

/** A self-contained ASCII cloud sky. Fills its parent and has no page-layout coupling. */
const AsciiSky = forwardRef<AsciiSkyHandle, AsciiSkyProps>(function AsciiSky(
  { fontFamily, interactive = true, className, style, ariaLabel, children },
  ref,
) {
  const hostRef = useRef<HTMLDivElement>(null);

  // Mutable live state. The RAF loop reads this ref directly; no React state updates.
  const paramsRef = useRef<AsciiSkyControlValues>({
    ...DEFAULT_CONTROL_VALUES,
  });
  // Internal, non-editable configuration. The scene mutates derived fields from paramsRef.
  const configRef = useRef(resolveAsciiSkyConfig());

  useImperativeHandle(
    ref,
    () => ({
      setParam(key, value) {
        paramsRef.current[key] = clampControlValue(key, value);
      },
      updateConfig(partial) {
        for (const definition of ASCII_SKY_CONTROLS) {
          const value = partial[definition.key];
          if (value !== undefined) {
            paramsRef.current[definition.key] = clampControlValue(
              definition.key,
              value,
            );
          }
        }
      },
      getConfig() {
        return { ...paramsRef.current };
      },
      resetConfig() {
        paramsRef.current = { ...DEFAULT_CONTROL_VALUES };
      },
    }),
    [],
  );

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const controller = new AbortController();
    let scene: AsciiSkyScene | undefined;

    void import("./scene")
      .then(({ createAsciiSkyScene }) =>
        createAsciiSkyScene(host, configRef.current, {
          fontFamily,
          interactive,
          signal: controller.signal,
          getParams: () => paramsRef.current,
        }),
      )
      .then((handle) => {
        scene = handle;
        if (controller.signal.aborted) handle.dispose();
      })
      .catch(() => {
        // No WebGL: the CSS gradient fallback remains visible.
      });

    return () => {
      controller.abort();
      scene?.dispose();
    };
  }, [fontFamily, interactive]);

  const ariaProps = ariaLabel
    ? { role: "img" as const, "aria-label": ariaLabel }
    : {};
  const { skyTop, skyBottom } = configRef.current.palette;

  return (
    <div
      ref={hostRef}
      className={`relative h-full w-full overflow-hidden [&>canvas]:block [&>canvas]:h-full [&>canvas]:w-full ${className ?? ""}`.trim()}
      style={{
        background: `linear-gradient(to top, var(--sky-bottom, ${skyBottom}), var(--sky-top, ${skyTop}))`,
        ...style,
      }}
      {...ariaProps}
    >
      {children ? (
        <div className="absolute inset-0 z-10">{children}</div>
      ) : null}
    </div>
  );
});

export default AsciiSky;

export type {
  AsciiSkyAsciiConfig,
  AsciiSkyConfig,
  AsciiSkyConfigOverrides,
  AsciiSkyControlDefinition,
  AsciiSkyControlKey,
  AsciiSkyControlValues,
  AsciiSkyFluffConfig,
  AsciiSkyPalette,
  AsciiSkyPreset,
  AsciiSkySkyConfig,
} from "./config";
export { ASCII_SKY_CONTROLS } from "./config";
