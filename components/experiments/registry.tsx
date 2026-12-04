"use client";

import dynamic from "next/dynamic";
import type { ComponentType } from "react";

export const experimentComponents: Record<string, ComponentType> = {
  "uv-basics": dynamic(
    () => import("@/components/experiments/uv-basics/UvBasics"),
    { ssr: false }
  ),
  "noise": dynamic(
    () => import("@/components/experiments/noise-fun/NoiseFunciton"),
    {ssr: false}
  ),
  "noise-uv": dynamic(
    () => import('@/components/experiments/noise-uv/NoiseUVFunction'),
    {ssr:false}
  ),
  "liquid-img": dynamic(
    () => import('@/components/experiments/liquid-image-hover/liquidImageHover'),
    {ssr:false}
  ),
  "chrome-sphere": dynamic(
    () => import('@/components/experiments/chrome-blob/ChromeBlob'),
    {ssr:false}
  ),
  "ascii-sphere": dynamic(
    () => import('@/components/experiments/ascii-sphere/AsciiSphere'),
    {ssr:false}
  ),
  "ascii-sky": dynamic(
    () => import("@/components/experiments/ascii-sky/AsciiSkyDemo"),
    { ssr: false }
  ),
  "sketch-trail": dynamic(
    () => import("@/components/experiments/sketch-trail/SketchTrail"),
    { ssr: false }
  ),
  "svg-to-3d": dynamic(
    () => import("@/components/experiments/svg-to-3d/SvgTo3D"),
    { ssr: false }
  ),
  "editorial-project-display": dynamic(
    () =>
      import(
        "@/components/experiments/editorial-project-display/EditorialProjectDisplay"
      ),
    { ssr: false }
  ),
  "pixel-divider": dynamic(
    () => import("@/components/experiments/pixel-divider/PixelDividerDemo"),
    { ssr: false }
  ),
};
