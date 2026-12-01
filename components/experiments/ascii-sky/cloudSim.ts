import type * as THREE from "three";
import {
  type AsciiSkyConfig,
  CLOUD_SIZE_BASIS_MIN,
  MAX_CLOUDS,
} from "./config";

type Cloud = {
  x: number;
  y: number;
  scale: number;
  depth: number; // 0 far, 1 near
  speed: number;
  seed: number;
  aspect: number;
  opacity: number;
  puff: number;
  puffV: number;
};

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max);

/** Cloud width in "scale" units */
const WIDTH_IN_SCALES = 4;
const HALF_WIDTH_IN_SCALES = 2;

/** Moves the clouds left to right, and lets the pointer puff them up on a spring. */
export class CloudSim {
  clouds: Cloud[] = [];
  power = 0;
  width = 1;
  height = 2;
  /** Width used for cloud size/speed; never drops below CLOUD_SIZE_BASIS_MIN. */
  basis = CLOUD_SIZE_BASIS_MIN;
  /** Multiplies drift speed. Lowered for reduced-motion users. */
  motion = 1;
  /** Set when seed data changes, so the static uniforms are not re-uploaded every frame. */
  seedsDirty = true;

  private lx = 0;
  private ly = 0;
  private hasLast = false;

  constructor(private readonly config: AsciiSkyConfig) {}

  /** Changes the active cloud count without resetting the positions of existing clouds. */
  setCount(count: number) {
    const target = clamp(Math.round(count), 0, MAX_CLOUDS);
    if (target === this.clouds.length) return;

    if (target < this.clouds.length) {
      this.clouds.length = target;
      this.seedsDirty = true;
      return;
    }

    this.grow(target - this.clouds.length, false);
  }

  private grow(amount: number, initial: boolean) {
    const start = this.clouds.length;
    const total = start + amount;
    for (let i = 0; i < amount; i++) {
      const c = {} as Cloud;
      this.spawn(c, initial, start + i, total);
      this.clouds.push(c);
    }
  }

  resize(w: number, h: number) {
    if (this.clouds.length) {
      // Positions follow the real viewport; size follows the floored basis.
      const kx = w / this.width;
      const ky = h / this.height;
      this.clouds.forEach((c) => {
        c.x *= kx;
        c.y *= ky;
      });
    }
    this.width = w;
    this.height = h;
    this.basis = Math.max(w, CLOUD_SIZE_BASIS_MIN);
    this.seedsDirty = true;

    const cfg = this.config.clouds;
    this.clouds.forEach((c) => {
      c.scale =
        (lerp(cfg.minWidth, cfg.maxWidth, c.depth) * this.basis) /
        WIDTH_IN_SCALES;
    });

    if (!this.clouds.length && cfg.count > 0) {
      this.grow(Math.min(cfg.count, MAX_CLOUDS), true);
    }
  }

  private spawn(c: Cloud, initial: boolean, index = 0, total = 1) {
    const cfg = this.config.clouds;
    const { width: W, height: H } = this;
    c.depth = rand(0, 1);
    const frac = lerp(cfg.minWidth, cfg.maxWidth, c.depth);
    c.scale = (frac * this.basis) / WIDTH_IN_SCALES;
    c.speed = lerp(cfg.minSpeed, cfg.maxSpeed, c.depth) * (this.basis / 1440);
    c.y = lerp(cfg.minY, cfg.maxY, Math.random()) * H;
    c.aspect = rand(cfg.minAspect, cfg.maxAspect);
    c.opacity = lerp(cfg.farOpacity, 1, c.depth);
    c.seed = rand(1, 100);
    this.seedsDirty = true;
    c.puff = 0;
    c.puffV = 0;
    if (initial) {
      // Spread the first batch across the screen so it does not start empty.
      const slot = (index + Math.random() * 0.8) / total;
      c.x =
        -HALF_WIDTH_IN_SCALES * c.scale +
        slot * (W + HALF_WIDTH_IN_SCALES * 2 * c.scale);
    } else {
      c.x = -HALF_WIDTH_IN_SCALES * c.scale - Math.random() * 0.25 * W;
    }
  }

  private inside(c: Cloud, px: number, py: number, grow = 1) {
    const dx = (px - c.x) / (1.7 * c.scale * grow);
    const dy = ((py - c.y) * c.aspect) / (0.8 * c.scale * grow);
    return dx * dx + dy * dy < 1;
  }

  /** Strong burst from a click or tap. Uses the live, turbulence-scaled impulse. */
  burst(px: number, py: number) {
    this.power = 1;
    this.clouds.forEach((c) => {
      if (this.inside(c, px, py, 1.15)) {
        c.puffV += this.config.fluff.clickImpulse;
      }
    });
  }

  update(dt: number, px: number, py: number, active: boolean) {
    const f = this.config.fluff;
    let speed = 0;
    if (active && this.hasLast) {
      speed = Math.hypot(px - this.lx, py - this.ly) / Math.max(dt, 1e-3);
    }
    this.lx = px;
    this.ly = py;
    this.hasLast = active;

    const move = Math.min(1, speed / f.speedForFull) * f.hoverStrength;
    this.power = Math.max(
      this.power * Math.exp(-dt * f.decay),
      active ? move : 0,
    );

    for (const c of this.clouds) {
      // Recomputed every frame so cloudSpeed changes take effect immediately.
      c.speed =
        lerp(
          this.config.clouds.minSpeed,
          this.config.clouds.maxSpeed,
          c.depth,
        ) *
        (this.basis / 1440);
      c.x += c.speed * dt * this.motion;
      if (c.x - HALF_WIDTH_IN_SCALES * c.scale > this.width) {
        this.spawn(c, false);
      }

      const touched = active && this.inside(c, px, py);
      if (touched) {
        c.puffV += Math.min(speed, f.speedForFull * 2) * f.moveImpulse * dt;
      }
      const target = touched ? 1 : 0;
      const acc =
        -f.puffStiffness * (c.puff - target) - f.puffDamping * c.puffV;
      c.puffV += acc * dt;
      c.puff += c.puffV * dt;
      if (c.puff < 0) {
        c.puff = 0;
        c.puffV = Math.max(c.puffV, 0);
      }
      c.puff = Math.min(c.puff, f.maxPuff);
    }
  }

  /** Per-frame data only. */
  write(clouds: THREE.Vector4[]) {
    this.clouds.forEach((c, i) => {
      clouds[i].set(c.x, c.y, c.scale, c.puff);
    });
  }

  /** Static-ish data: only uploaded when a cloud respawns or the viewport changes. */
  writeSeeds(seeds: THREE.Vector4[]) {
    if (!this.seedsDirty) return;
    this.clouds.forEach((c, i) => {
      seeds[i].set(c.seed, c.depth, c.aspect, c.opacity);
    });
    this.seedsDirty = false;
  }
}
