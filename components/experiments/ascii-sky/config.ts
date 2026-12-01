/** Maximum number of clouds the shaders can hold. The public schema caps cloudCount at 8. */
export const MAX_CLOUDS = 10;

/**
 * Minimum width used to size clouds. Without this, cloud scale follows the
 * viewport width and phones get tiny, sparse clouds compared to desktop.
 */
export const CLOUD_SIZE_BASIS_MIN = 900;

export type AsciiSkyPreset = "day" | "night" | "dusk" | "mono";

export type AsciiSkyPalette = {
  /** Sky colour at the top of the viewport. */
  skyTop: string;
  /** Sky colour at the bottom of the viewport. */
  skyBottom: string;
  /** Flat colour used for the ASCII clouds. */
  cloud: string;
};

export type AsciiSkyAsciiConfig = {
  /** Size of one character cell in CSS px. Keep width:height at about 0.6. */
  cellWidth: number;
  cellHeight: number;
  /** Multiplier applied to the cell size on screens narrower than 640px. */
  mobileCellScale: number;
  /** Characters used for the clouds. The shader sorts them by ink density. */
  ramp: string;
  fontWeight: number;
  /** Cloud density below this shows nothing. Raise it for crisper cloud edges. */
  visibleThreshold: number;
  /** 0 = only glyphs, 1 = glyphs on a solid white cloud body. */
  cloudFill: number;
  /** Below 1 pushes glyphs toward dense characters sooner, so clouds read whiter. */
  glyphBias: number;
};

export type AsciiSkySkyConfig = {
  /** Number of colour steps in the dithered gradient. Fewer = chunkier dither. */
  levels: number;
  /** Size of one dither pixel in CSS px. */
  ditherPx: number;
  /** Film grain strength. */
  grain: number;
  /** Star brightness. Set to 0 to disable stars. */
  starBrightness: number;
};

export type AsciiSkyCloudsConfig = {
  /** How many clouds are on screen at once. Clamped to MAX_CLOUDS. */
  count: number;
  /** Cloud width as a fraction of the viewport width. Near clouds are larger. */
  minWidth: number;
  maxWidth: number;
  /** Drift speed in px per second at a 1440px wide viewport. */
  minSpeed: number;
  maxSpeed: number;
  /** Vertical band the clouds may spawn in, as a fraction of the viewport height. */
  minY: number;
  maxY: number;
  /** Cloud flatness. Higher = flatter. */
  minAspect: number;
  maxAspect: number;
  /** How ragged the thin edges are. 0 = smooth blobs, 1 = very eroded. */
  edgeErosion: number;
  /** Opacity of the farthest cloud. Nearest is always 1. */
  farOpacity: number;
};

export type AsciiSkyFluffConfig = {
  /** Radius in px of the turbulence around the pointer. */
  radius: number;
  /** Pointer speed (px/s) that gives the full effect. */
  speedForFull: number;
  /** Strength of the effect while just hovering, 0 to 1. */
  hoverStrength: number;
  /** How quickly the turbulence fades after the pointer stops, per second. */
  decay: number;
  /** Spring that makes a touched cloud puff up and settle. */
  puffStiffness: number;
  puffDamping: number;
  /** How much pointer speed pushes a cloud, and how hard a click does. */
  moveImpulse: number;
  clickImpulse: number;
  maxPuff: number;
};

export type AsciiSkyConfig = {
  /** Cap on device pixel ratio. Lower it for weaker GPUs. */
  maxDpr: number;
  ascii: AsciiSkyAsciiConfig;
  sky: AsciiSkySkyConfig;
  clouds: AsciiSkyCloudsConfig;
  fluff: AsciiSkyFluffConfig;
  palette: AsciiSkyPalette;
};

export type AsciiSkyConfigOverrides = {
  maxDpr?: number;
  ascii?: Partial<AsciiSkyAsciiConfig>;
  sky?: Partial<AsciiSkySkyConfig>;
  clouds?: Partial<AsciiSkyCloudsConfig>;
  fluff?: Partial<AsciiSkyFluffConfig>;
  palette?: Partial<AsciiSkyPalette>;
};

/* -------------------------------------------------------------------------- */
/* The six public, real-time controls. Everything else stays an internal default. */
/* -------------------------------------------------------------------------- */

export type AsciiSkyControlKey =
  | "cloudCount"
  | "cloudSpeed"
  | "glyphSize"
  | "cloudFill"
  | "edgeErosion"
  | "pointerTurbulence";

export type AsciiSkyControlValues = Record<AsciiSkyControlKey, number>;

export type AsciiSkyControlDefinition = {
  key: AsciiSkyControlKey;
  label: string;
  min: number;
  max: number;
  step: number;
  defaultValue: number;
};

/** Single source of truth for slider bounds, steps, labels and initial values. */
export const ASCII_SKY_CONTROLS = [
  {
    key: "cloudCount",
    label: "Cloud Count",
    min: 1,
    max: 8,
    step: 1,
    defaultValue: 8,
  },
  {
    key: "cloudSpeed",
    label: "Cloud Speed",
    min: 0,
    max: 120,
    step: 1,
    defaultValue: 44,
  },
  {
    key: "glyphSize",
    label: "Glyph Size",
    min: 8,
    max: 28,
    step: 1,
    defaultValue: 16,
  },
  {
    key: "cloudFill",
    label: "Cloud Fill",
    min: 0,
    max: 1,
    step: 0.05,
    defaultValue: 0.2,
  },
  {
    key: "edgeErosion",
    label: "Edge Erosion",
    min: 0,
    max: 1,
    step: 0.05,
    defaultValue: 0.55,
  },
  {
    key: "pointerTurbulence",
    label: "Pointer Turbulence",
    min: 0,
    max: 2,
    step: 0.05,
    defaultValue: 0.9,
  },
] as const satisfies readonly AsciiSkyControlDefinition[];

export const DEFAULT_CONTROL_VALUES: AsciiSkyControlValues = {
  cloudCount: 8,
  cloudSpeed: 44,
  glyphSize: 16,
  cloudFill: 0.2,
  edgeErosion: 0.55,
  pointerTurbulence: 0.9,
};

const CONTROL_BY_KEY = Object.fromEntries(
  ASCII_SKY_CONTROLS.map((definition) => [definition.key, definition]),
) as Record<AsciiSkyControlKey, AsciiSkyControlDefinition>;

/** Clamps to the schema bounds and snaps to the control's step. */
export function clampControlValue(
  key: AsciiSkyControlKey,
  value: number,
): number {
  const definition = CONTROL_BY_KEY[key];
  if (!Number.isFinite(value)) return definition.defaultValue;

  const clamped = Math.min(definition.max, Math.max(definition.min, value));
  const decimals =
    definition.step >= 1
      ? 0
      : (String(definition.step).split(".")[1]?.length ?? 2);
  return Number(clamped.toFixed(decimals));
}

/* -------------------------------------------------------------------------- */
/* Internal defaults from the portfolio's heroConfig. */
/* -------------------------------------------------------------------------- */

const DEFAULT_ASCII: AsciiSkyAsciiConfig = {
  cellWidth: 10,
  cellHeight: 16,
  mobileCellScale: 0.85,
  ramp: " .,:;-=+*oO#%@",
  fontWeight: 600,
  visibleThreshold: 0.05,
  cloudFill: 0.2,
  glyphBias: 0.6,
};

const DEFAULT_SKY: AsciiSkySkyConfig = {
  levels: 7,
  ditherPx: 2,
  grain: 0.04,
  starBrightness: 0,
};

const DEFAULT_CLOUDS: AsciiSkyCloudsConfig = {
  count: 8,
  minWidth: 0.3,
  maxWidth: 0.6,
  minSpeed: 14,
  maxSpeed: 44,
  minY: 0,
  maxY: 0.9,
  minAspect: 0.95,
  maxAspect: 1.4,
  edgeErosion: 0.55,
  farOpacity: 0.6,
};

const DEFAULT_FLUFF: AsciiSkyFluffConfig = {
  radius: 150,
  speedForFull: 900,
  hoverStrength: 0.9,
  decay: 2.4,
  puffStiffness: 36,
  puffDamping: 4.8,
  moveImpulse: 0.012,
  clickImpulse: 5,
  maxPuff: 1.8,
};

const DEFAULT_PALETTE: AsciiSkyPalette = {
  skyTop: "#1456c8",
  skyBottom: "#5d9cf2",
  cloud: "#f1f1f1",
};

function createPreset(
  palette: AsciiSkyPalette,
  sky: Partial<AsciiSkySkyConfig> = {},
): AsciiSkyConfig {
  return {
    maxDpr: 2,
    ascii: { ...DEFAULT_ASCII },
    sky: { ...DEFAULT_SKY, ...sky },
    clouds: { ...DEFAULT_CLOUDS },
    fluff: { ...DEFAULT_FLUFF },
    palette: { ...palette },
  };
}

/** Ready-made configurations. `day` mirrors the original portfolio hero. */
export const PRESETS: Record<AsciiSkyPreset, AsciiSkyConfig> = {
  day: createPreset(DEFAULT_PALETTE),
  night: createPreset(
    {
      skyTop: "#030a24",
      skyBottom: "#1b4fb0",
      cloud: "#f1f1f1",
    },
    { starBrightness: 0.55, grain: 0.05 },
  ),
  dusk: createPreset(
    {
      skyTop: "#241447",
      skyBottom: "#d9776c",
      cloud: "#fff0e6",
    },
    { starBrightness: 0.2 },
  ),
  mono: createPreset(
    {
      skyTop: "#101114",
      skyBottom: "#34363c",
      cloud: "#f4f4f4",
    },
    { starBrightness: 0.1 },
  ),
};

export const DEFAULT_PRESET: AsciiSkyPreset = "day";
export const DEFAULT_CONFIG = PRESETS[DEFAULT_PRESET];

export type AsciiSkyConfigOptions = {
  preset?: AsciiSkyPreset;
  /** Character ramp override. */
  charset?: string;
  /** Palette override applied last. */
  palette?: Partial<AsciiSkyPalette>;
  /** Advanced nested overrides. */
  config?: AsciiSkyConfigOverrides;
};

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max);

/** Copies defined values from `override` onto `base`, ignoring undefined keys. */
function mergeDefined<T extends object>(base: T, override?: Partial<T>): T {
  const result = { ...base };
  if (!override) return result;

  for (const key of Object.keys(override) as Array<keyof T>) {
    const value = override[key];
    if (value !== undefined) result[key] = value as T[keyof T];
  }

  return result;
}

/** Resolves a preset + overrides into a full config without touching public controls. */
export function resolveAsciiSkyConfig(
  options: AsciiSkyConfigOptions = {},
): AsciiSkyConfig {
  const preset = options.preset ?? DEFAULT_PRESET;
  const base = PRESETS[preset] ?? PRESETS[DEFAULT_PRESET];
  const overrides = options.config ?? {};

  const config: AsciiSkyConfig = {
    maxDpr: overrides.maxDpr ?? base.maxDpr,
    ascii: mergeDefined(base.ascii, overrides.ascii),
    sky: mergeDefined(base.sky, overrides.sky),
    clouds: mergeDefined(base.clouds, overrides.clouds),
    fluff: mergeDefined(base.fluff, overrides.fluff),
    palette: mergeDefined(
      mergeDefined(base.palette, overrides.palette),
      options.palette,
    ),
  };

  if (options.charset !== undefined && options.charset.length > 0) {
    config.ascii.ramp = options.charset;
  }
  if (!config.ascii.ramp) {
    config.ascii.ramp = DEFAULT_ASCII.ramp;
  }
  config.maxDpr = clamp(config.maxDpr, 0.5, 4);
  config.clouds.count = clamp(Math.round(config.clouds.count), 0, MAX_CLOUDS);

  return config;
}

/**
 * Projects the six live control values onto the internal config object.
 * Called from the RAF loop so slider changes never rebuild the scene or React tree.
 */
export function applyAsciiSkyControls(
  config: AsciiSkyConfig,
  values: AsciiSkyControlValues,
): void {
  config.clouds.count = Math.min(Math.round(values.cloudCount), MAX_CLOUDS);
  config.clouds.maxSpeed = values.cloudSpeed;
  config.clouds.minSpeed = values.cloudSpeed * 0.32;

  config.ascii.cellHeight = values.glyphSize;
  config.ascii.cellWidth = Math.round(values.glyphSize * 0.625);
  config.ascii.cloudFill = values.cloudFill;

  config.clouds.edgeErosion = values.edgeErosion;

  const turbulenceRatio =
    values.pointerTurbulence / DEFAULT_CONTROL_VALUES.pointerTurbulence;
  config.fluff.clickImpulse = DEFAULT_FLUFF.clickImpulse * turbulenceRatio;
}

/** Returns the turbulence ratio used to scale click and shader pointer impulses. */
export function pointerTurbulenceScale(values: AsciiSkyControlValues): number {
  return values.pointerTurbulence / DEFAULT_CONTROL_VALUES.pointerTurbulence;
}
