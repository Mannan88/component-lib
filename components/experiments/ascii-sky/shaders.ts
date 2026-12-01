/** MAX_CLOUDS comes from config (10). The public cloudCount control is capped at 8. */
import { MAX_CLOUDS } from "./config";

export const fullscreenVertex = /* glsl */ `
  void main() {
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

/**
 * Pass 1: runs once per character cell (the render target is cols x rows pixels).
 * Output: R = cloud density.
 * Density is high at the centre of a cloud and falls off toward the edges, so the ASCII glyphs get
 * thinner at the edges and fuller in the middle. That is what gives the flat white cloud its volume.
 */
export const fieldFragment = /* glsl */ `
  #define MAX_CLOUDS ${MAX_CLOUDS}
  #define LOBES 7

  uniform vec2 uRes;
  uniform vec2 uCell;
  uniform float uTime;
  uniform int uCount;
  uniform vec4 uClouds[MAX_CLOUDS];   // x, y, scale, puff
  uniform vec4 uSeeds[MAX_CLOUDS];    // seed, depth, aspect, opacity
  uniform vec2 uPointer;
  uniform float uPointerPower;
  uniform float uPointerRadius;
  uniform float uErosion;

  float hash11(float p) {
    p = fract(p * 0.1031);
    p *= p + 33.33;
    p *= p + p;
    return fract(p);
  }
  float hash21(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }
  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }
  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * vnoise(p);
      p = p * 2.03 + 17.1;
      a *= 0.5;
    }
    return v;
  }

  // Turbulence around the pointer: this is the "fluff" you feel when you touch a cloud.
  vec2 fluffWarp(vec2 p, out float m) {
    vec2 d = p - uPointer;
    float r = length(d);
    m = (1.0 - smoothstep(0.0, uPointerRadius, r)) * uPointerPower;
    // Skip two fbm() evaluations per cell when the pointer is inactive or nowhere near this cell.
    if (m <= 0.001) return p;
    vec2 n = vec2(
      fbm(p * 0.018 + vec2(uTime * 0.9, 0.0)),
      fbm(p * 0.018 + vec2(41.3, -uTime * 0.9))
    ) - 0.5;
    return p + n * uPointerRadius * 1.1 * m;
  }

  // q is already cloud-local (including aspect), so callers can cheaply reject distant cells first.
  float cloudAt(vec2 q, vec4 s, float m, float puff) {
    float pf = puff + m * 0.6;
    float puffScale = 1.0 + pf * 0.3;
    float jigScale = pf * 0.3;
    float sum = 0.0;
    for (int k = 0; k < LOBES; k++) {
      float fk = float(k);
      float h1 = hash11(s.x * 13.1 + fk * 7.7);
      float h2 = hash11(s.x * 5.3 + fk * 3.1);
      float h3 = hash11(s.x * 9.7 + fk * 1.9);
      float u = (fk / float(LOBES - 1) - 0.5) * 2.0;           // -1..1 across the cloud
      vec2 off = vec2(u * 1.15 + (h1 - 0.5) * 0.25, -h2 * 0.3 * (1.0 - u * u));
      float r = mix(0.32, 0.55, h3) * (1.18 - 0.5 * u * u) * puffScale;
      vec2 jig = vec2(
        vnoise(vec2(fk * 3.1, uTime * 0.9 + s.x)),
        vnoise(vec2(fk * 5.7 + 9.0, uTime * 0.8 - s.x))
      ) - 0.5;
      off += jig * jigScale;
      vec2 d = (q - off) / r;
      float core = max(1.0 - dot(d, d), 0.0);
      sum += core * core;                                       // thick centre, thin edge
    }
    float dens = 1.0 - exp(-sum * 1.7);
    dens *= 1.0 - smoothstep(0.12, 0.4, q.y);                  // flattish underside

    if (dens > 0.001 && uErosion > 0.001) {
      float n = fbm(q * 3.4 + vec2(s.x * 10.0, uTime * 0.04));
      float er = uErosion * (1.0 - clamp(puff + m, 0.0, 1.0) * 0.5);
      dens = clamp(dens - (1.0 - n) * er * (1.0 - dens), 0.0, 1.0);  // ragged thin edges
    }
    return dens * s.w;
  }

  float field(vec2 p) {
    float m;
    vec2 w = fluffWarp(p, m);
    float d = 0.0;
    for (int i = 0; i < MAX_CLOUDS; i++) {
      if (i >= uCount) break;
      vec4 c = uClouds[i];
      vec4 s = uSeeds[i];
      vec2 q = (w - c.xy) / c.z;
      q.y *= s.z;

      // Cheap reject: cells outside a cloud's possible extent skip all lobe/fbm work.
      if (abs(q.x) <= 3.0 && q.y >= -2.0 && q.y <= 0.5) {
        d = 1.0 - (1.0 - d) * (1.0 - cloudAt(q, s, m, c.w));
        if (d > 0.999) break; // fully opaque: later clouds cannot change the result
      }
    }
    return d;
  }

  void main() {
    // Centre of this cell in CSS px, y measured downward from the top.
    vec2 p = vec2(gl_FragCoord.x * uCell.x, uRes.y - gl_FragCoord.y * uCell.y);
    float d = field(p);
    gl_FragColor = vec4(d, 0.0, 0.0, 1.0);
  }
`;

/**
 * Pass 2: runs per screen pixel. Draws the dithered sky, then for every character cell picks a glyph
 * from the atlas according to the cloud density in that cell.
 */
export const compositeFragment = /* glsl */ `
  uniform vec2 uRes;
  uniform float uDpr;
  uniform vec2 uCell;
  uniform vec2 uGrid;
  uniform float uTime;
  uniform sampler2D uField;
  uniform sampler2D uAtlas;
  uniform float uGlyphs;
  uniform vec3 uSkyTop;
  uniform vec3 uSkyBottom;
  uniform vec3 uCloud;
  uniform float uLevels;
  uniform float uDitherPx;
  uniform float uGrain;
  uniform float uStars;
  uniform float uCloudFill;
  uniform float uThreshold;
  uniform float uGlyphBias;

  const float BAYER4[16] = float[16](
    0.0, 8.0, 2.0, 10.0,
    12.0, 4.0, 14.0, 6.0,
    3.0, 11.0, 1.0, 9.0,
    15.0, 7.0, 13.0, 5.0
  );
  float bayer4(vec2 p) {
    ivec2 i = ivec2(mod(p, 4.0));
    return BAYER4[i.x + i.y * 4] / 16.0 + 1.0 / 32.0;
  }
  float hash(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  void main() {
    vec2 px = gl_FragCoord.xy / uDpr;
    vec2 uv = px / uRes;

    // --- Sky: vertical gradient quantised with an ordered dither, plus a little grain.
    vec2 dp = floor(gl_FragCoord.xy / (uDitherPx * uDpr));
    float q = clamp(floor(uv.y * uLevels + bayer4(dp)) / uLevels, 0.0, 1.0);
    vec3 sky = mix(uSkyBottom, uSkyTop, q);
    sky += (hash(gl_FragCoord.xy + fract(uTime) * 91.7) - 0.5) * uGrain;

    vec2 cellId = floor(px / uCell);
    vec2 local = fract(px / uCell);

    // --- Stars. Skip the hash/sin/smoothstep work when disabled.
    if (uStars > 0.0) {
      float sh = hash(cellId * 1.37);
      float star = step(0.988, sh) * uStars
        * (0.5 + 0.5 * sin(uTime * 1.5 + sh * 80.0))
        * (1.0 - smoothstep(0.0, 0.22, distance(local, vec2(0.5))))
        * smoothstep(0.35, 0.9, uv.y);
      sky += star;
    }

    // --- Clouds: one glyph per cell, chosen by density.
    vec3 f = texture2D(uField, (cellId + 0.5) / uGrid).rgb;
    float d = f.r;
    float visible = smoothstep(uThreshold, uThreshold + 0.05, d);
    float gi = floor(clamp(pow(d, uGlyphBias), 0.0, 0.999) * uGlyphs);
    float lx = clamp(local.x, 0.02, 0.98);
    float a = texture2D(uAtlas, vec2((gi + lx) / uGlyphs, local.y)).r;

    // Flat white: one colour, with glyph density doing all the shading.
    vec3 col = mix(sky, uCloud, visible * d * uCloudFill);
    col = mix(col, uCloud, visible * a);

    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;
