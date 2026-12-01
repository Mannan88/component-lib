import * as THREE from "three";

/**
 * Draws the ASCII ramp into a one-row texture. Glyphs are sorted by how much ink they use,
 * so the order is always light to dense no matter which characters you put in the config.
 *
 * Atlas resolution tracks glyphSize, so the texture is only rebuilt when that control changes.
 */
export function buildGlyphAtlas(
  ramp: string,
  fontFamily: string,
  weight: number,
  glyphSize = 16,
) {
  const chars = [...new Set(ramp.split(""))];
  // 16px -> 48x80, matching the original portfolio atlas and its 0.6 cell aspect.
  const cw = Math.max(24, Math.round(glyphSize * 3));
  const ch = Math.max(40, Math.round(glyphSize * 5));
  const font = `${weight} ${Math.round(ch * 0.72)}px ${fontFamily}`;

  const measure = document.createElement("canvas");
  measure.width = cw;
  measure.height = ch;
  const mctx = measure.getContext("2d", { willReadFrequently: true });
  if (!mctx) throw new Error("Could not create a 2D canvas context.");

  const ink = (c: string) => {
    mctx.fillStyle = "#000";
    mctx.fillRect(0, 0, cw, ch);
    mctx.fillStyle = "#fff";
    mctx.font = font;
    mctx.textAlign = "center";
    mctx.textBaseline = "middle";
    mctx.fillText(c, cw / 2, ch / 2 + ch * 0.04);
    const data = mctx.getImageData(0, 0, cw, ch).data;
    let sum = 0;
    for (let i = 0; i < data.length; i += 4) sum += data[i];
    return sum;
  };

  const sorted = chars
    .map((c) => ({ c, v: c === " " ? 0 : ink(c) }))
    .sort((a, b) => a.v - b.v)
    .map((g) => g.c);

  const canvas = document.createElement("canvas");
  canvas.width = cw * sorted.length;
  canvas.height = ch;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not create a 2D canvas context.");
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#fff";
  ctx.font = font;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  sorted.forEach((c, i) => {
    ctx.fillText(c, i * cw + cw / 2, ch / 2 + ch * 0.04);
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.NoColorSpace; // coverage data, not a colour
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;

  return { texture, count: sorted.length };
}
