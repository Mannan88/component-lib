"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Image from "next/image";
import Link from "next/link";
import { type CSSProperties, useRef, useState } from "react";

gsap.registerPlugin(ScrollTrigger, useGSAP);

/* ───────────── CONFIG ─────────────
   CAMERA PATH: POINTS = [x, y, projectIndex?]  (y positive = up, units relative to --ux)
   The camera moves at constant x speed; its y follows the smoothed curve.
   A point with a 3rd value gets that project's featured card, centred on screen
   the moment the camera reaches it. Keep x increasing, MIN..MAX points, exactly 4 anchors. */
const MIN_POINTS = 6;
const MAX_POINTS = 14;
type Pt = [x: number, y: number, project?: number];

const POINTS: Pt[] = [
  [0, 0],
  [2, 0],
  [3, 1, 0], // crest
  [4, 0],
  [5, -1, 1], // trough
  [6, -1],
  [7, 0],
  [8.5, 1.2, 2], // crest
  [9.5, 0.2],
  [10.5, -1, 3], // trough
  [12, 0],
  [13, 0.4],
];

/* Filler images: `at` = position along the curve (1.5 = halfway between points 1 and 2),
   `dy` = vertical offset (units), `w` = width (units), `speed` = parallax drift (px). */
const FILLERS = [
  { at: 1.0, dy: 1.5, w: 0.5, r: "3/4", speed: 50 },
  { at: 1.3, dy: -1.5, w: 0.4, r: "1/1", speed: -40 },
  { at: 3.0, dy: 1.6, w: 0.5, r: "4/5", speed: 60 },
  { at: 5.6, dy: 1.6, w: 0.55, r: "16/10", speed: -50 },
  { at: 5.9, dy: -1.3, w: 0.4, r: "3/4", speed: 40 },
  { at: 8.3, dy: 1.7, w: 0.45, r: "1/1", speed: -60 },
  { at: 8.4, dy: -1.7, w: 0.5, r: "16/10", speed: 50 },
  { at: 10.2, dy: 1.5, w: 0.45, r: "4/5", speed: -40 },
];

const PROJECTS = [
  {
    slug: "project-1",
    title: "Project 1",
    tag: "Case study",
    lines: ["A placeholder case study for a", "product design and build."],
  },
  {
    slug: "project-2",
    title: "Project 2",
    tag: "Case study",
    lines: ["A generic editorial layout with", "imagery and motion."],
  },
  {
    slug: "project-3",
    title: "Project 3",
    tag: "Case study",
    lines: ["A sample interface concept focused", "on clarity and rhythm."],
  },
  {
    slug: "project-4",
    title: "Project 4",
    tag: "Case study",
    lines: ["An experimental campaign page", "built around scroll."],
  },
] as const;

const UNIT_RATIO = 0.4; // --uy = --ux * ratio
const PAD = 1.5; // left padding (units)
const TAIL = 3.6; // right padding after last point (units)
const END_EXTRA = 1.5; // camera glides this far past the last point (CTA lives here)

/* ───────────── VALIDATION ───────────── */
const n = POINTS.length;
const anchors = POINTS.filter((p) => p[2] !== undefined);
if (n < MIN_POINTS || n > MAX_POINTS) {
  throw new Error(
    `Work path needs ${MIN_POINTS}-${MAX_POINTS} points, got ${n}`,
  );
}
if (anchors.length !== PROJECTS.length) {
  throw new Error(
    `Work path needs exactly ${PROJECTS.length} project anchors, got ${anchors.length}`,
  );
}
if (POINTS.some((p, i) => i > 0 && p[0] <= POINTS[i - 1][0])) {
  throw new Error("Work path x values must be strictly increasing");
}

/* ───────────── GEOMETRY (pure, module level) ───────────── */
const seg = (i: number) => {
  const p0 = POINTS[Math.max(i - 1, 0)];
  const p1 = POINTS[i];
  const p2 = POINTS[i + 1];
  const p3 = POINTS[Math.min(i + 2, n - 1)];
  return [
    p1,
    [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6],
    [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6],
    p2,
  ] as const;
};

const pointAt = (f: number) => {
  const i = Math.min(Math.floor(f), n - 2);
  const t = f - i;
  const u = 1 - t;
  const [a, b, c, d] = seg(i);
  const m = (k: 0 | 1) =>
    u * u * u * a[k] +
    3 * u * u * t * b[k] +
    3 * u * t * t * c[k] +
    t * t * t * d[k];
  return [m(0), m(1)] as const;
};

/* camera height lookup: y of the curve at camera x */
const TABLE = Array.from({ length: (n - 1) * 40 + 1 }, (_, i) =>
  pointAt(i / 40),
);
const yAt = (x: number) => {
  const last = TABLE[TABLE.length - 1];
  if (x <= TABLE[0][0]) return TABLE[0][1];
  if (x >= last[0]) return last[1];
  let lo = 0;
  let hi = TABLE.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (TABLE[mid][0] <= x) lo = mid;
    else hi = mid;
  }
  const [x0, y0] = TABLE[lo];
  const [x1, y1] = TABLE[hi];
  return y0 + (y1 - y0) * ((x - x0) / (x1 - x0));
};

const W = POINTS[n - 1][0] + PAD + TAIL;
const X0 = POINTS[0][0];
const X1 = POINTS[n - 1][0] + END_EXTRA;
const LAST_Y = POINTS[n - 1][1];

const pos = (x: number, y: number) => ({
  left: `calc(${x + PAD} * var(--ux))`,
  top: `calc(50% - ${y} * var(--uy))`,
});

const FEATURED = anchors.map((p) => ({
  x: p[0],
  y: p[1],
  project: PROJECTS[p[2] as number],
  index: p[2] as number,
}));
const FILL = FILLERS.map((f, i) => {
  const [cx, cy] = pointAt(f.at);
  return { ...f, x: cx, y: cy + f.dy, seed: `work-fill-${i}` };
});

const img = (seed: string, w: number, h: number) =>
  `https://picsum.photos/seed/${seed}/${w}/${h}`;

/* ───────────── SMALL PRESENTATIONAL HELPERS ───────────── */
const splitChars = (text: string) => {
  const seen = new Map<string, number>();
  return [...text].map((char) => {
    const count = seen.get(char) ?? 0;
    seen.set(char, count + 1);
    return { char, key: `${char}-${count}` };
  });
};

const Chars = ({ text, attr }: { text: string; attr: string }) => (
  <span className="inline-flex overflow-hidden whitespace-nowrap pb-[0.12em]">
    <span className="sr-only">{text}</span>
    {splitChars(text).map(({ char, key }) => (
      <span
        key={`${attr}-${key}`}
        aria-hidden
        {...{ [attr]: "" }}
        className="inline-block will-change-transform"
      >
        {char === " " ? "\u00A0" : char}
      </span>
    ))}
  </span>
);

const Line = ({ text }: { text: string }) => (
  <span className="block overflow-hidden">
    <span data-line className="block will-change-transform">
      {text}
    </span>
  </span>
);

/* ───────────── PAGE ───────────── */
export default function EditorialProjectDisplay() {
  const scroller = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLElement>(null);
  const view = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const [hasScrolled, setHasScrolled] = useState(false);

  useGSAP(
    () => {
      const scrollerEl = scroller.current;
      const section = root.current;
      const viewport = view.current;
      const trackEl = track.current;
      if (!scrollerEl || !section || !viewport || !trackEl) return;

      const q = gsap.utils.selector(section);
      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.set(viewport, { overflowX: "hidden" });

        const ux = () => trackEl.offsetWidth / W; // px per grid unit
        const dist = () => (X1 - X0) * ux();
        const outroLen = () => window.innerHeight * 0.7;
        const camX = (cx: number) =>
          viewport.clientWidth / 2 - (cx + PAD) * ux();

        /* camera: constant x, y follows the curve */
        const setY = gsap.quickSetter(trackEl, "y", "px");
        const follow = () => {
          const u = ux();
          const cx =
            (viewport.clientWidth / 2 -
              Number(gsap.getProperty(trackEl, "x"))) /
              u -
            PAD;
          setY(yAt(cx) * u * UNIT_RATIO);
        };

        const scroll = gsap.fromTo(
          trackEl,
          { x: () => camX(X0) },
          {
            x: () => camX(X1),
            ease: "none",
            onUpdate: follow,
            scrollTrigger: {
              trigger: section,
              scroller: scrollerEl,
              start: 0,
              end: () => dist(),
              scrub: true,
              invalidateOnRefresh: true,
              onRefresh: follow,
            },
          },
        );

        /* entry: heading chars */
        gsap.fromTo(
          q("[data-h]"),
          { yPercent: 110 },
          {
            yPercent: 0,
            duration: 0.9,
            stagger: 0.07,
            ease: "power3.out",
            scrollTrigger: {
              trigger: section,
              scroller: scrollerEl,
              start: "top 60%",
              toggleActions: "play none none reverse",
            },
          },
        );

        /* featured cards */
        q<HTMLElement>("[data-card]").forEach((card) => {
          const c = gsap.utils.selector(card);
          gsap
            .timeline({
              scrollTrigger: {
                trigger: card,
                scroller: scrollerEl,
                containerAnimation: scroll,
                start: "left 80%",
                toggleActions: "play none none reverse",
              },
            })
            .fromTo(
              c("[data-mask]"),
              { clipPath: "inset(0 0 100% 0)" },
              { clipPath: "inset(0 0 0% 0)", duration: 1, ease: "power3.out" },
            )
            .fromTo(
              c("[data-img]"),
              { scale: 1.3 },
              { scale: 1, duration: 1.4, ease: "power3.out" },
              0,
            )
            .fromTo(
              c("[data-tag]"),
              { autoAlpha: 0, y: 10 },
              { autoAlpha: 1, y: 0, duration: 0.5 },
              0.3,
            )
            .fromTo(
              c("[data-ch]"),
              { yPercent: 110 },
              {
                yPercent: 0,
                duration: 0.7,
                stagger: 0.025,
                ease: "power3.out",
              },
              0.4,
            )
            .fromTo(
              c("[data-line]"),
              { yPercent: 110 },
              {
                yPercent: 0,
                duration: 0.8,
                stagger: 0.12,
                ease: "power3.out",
              },
              0.6,
            );
        });

        /* fillers: clip reveal + parallax */
        q<HTMLElement>("[data-filler]").forEach((filler) => {
          const c = gsap.utils.selector(filler);
          gsap.fromTo(
            c("[data-mask]"),
            { clipPath: "inset(0 100% 0 0)" },
            {
              clipPath: "inset(0 0% 0 0)",
              duration: 1,
              ease: "power3.out",
              scrollTrigger: {
                trigger: filler,
                scroller: scrollerEl,
                containerAnimation: scroll,
                start: "left 92%",
                toggleActions: "play none none reverse",
              },
            },
          );
          const s = Number(filler.dataset.speed);
          gsap.fromTo(
            filler,
            { x: s },
            {
              x: -s,
              ease: "none",
              scrollTrigger: {
                trigger: filler,
                scroller: scrollerEl,
                containerAnimation: scroll,
                start: "left right",
                end: "right left",
                scrub: true,
              },
            },
          );
        });

        /* outro: text staggers out, CTA staggers in at the camera's final stop */
        gsap
          .timeline({
            scrollTrigger: {
              trigger: section,
              scroller: scrollerEl,
              start: () => dist(),
              end: () => dist() + outroLen(),
              scrub: true,
              invalidateOnRefresh: true,
            },
          })
          .fromTo(
            q("[data-card] [data-line], [data-card] [data-ch]"),
            { yPercent: 0 },
            {
              yPercent: -110,
              duration: 0.6,
              stagger: 0.015,
              immediateRender: false,
            },
            0,
          )
          .fromTo(
            q("[data-h]"),
            { yPercent: 0 },
            {
              yPercent: -110,
              duration: 0.6,
              stagger: 0.04,
              immediateRender: false,
            },
            0,
          )
          .fromTo(
            q("[data-cta]"),
            { yPercent: 110 },
            {
              yPercent: 0,
              duration: 0.6,
              stagger: 0.04,
              ease: "power3.out",
            },
            0.5,
          );
      });

      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <div
      ref={scroller}
      className="relative h-full w-full overflow-x-hidden overflow-y-auto overscroll-contain bg-[#f2f4f7] text-[#0a0b0d] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      style={
        {
          "--ux": "clamp(220px, min(28vw, 52vh), 560px)",
          "--uy": `calc(var(--ux) * ${UNIT_RATIO})`,
          "--bg": "#f2f4f7",
          "--ink": "#0a0b0d",
          "--ink-soft": "rgba(10, 11, 13, 0.66)",
          "--sky-top": "#5e16eb",
        } as CSSProperties
      }
      onScroll={(event) => {
        const next = event.currentTarget.scrollTop > 24;
        if (next !== hasScrolled) setHasScrolled(next);
      }}
    >
      <section
        id="work"
        ref={root}
        className="sticky top-0 h-full w-full overflow-hidden bg-(--bg) text-(--ink)"
      >
        {/* scroll hint */}
        <div
          aria-hidden={hasScrolled}
          className={`pointer-events-none absolute left-1/2 top-5 z-30 -translate-x-1/2 transition-all duration-500 ${
            hasScrolled
              ? "-translate-y-2 opacity-0"
              : "translate-y-0 opacity-100"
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
            Scroll to travel through the work
          </div>
        </div>

        {/* fixed heading */}
        <div
          className="pointer-events-none absolute left-1/2 top-1/2 z-10 flex items-baseline gap-4"
          style={{ translate: "-50% -50%" }}
        >
          <h2 className="text-5xl font-semibold tracking-tighter md:text-7xl">
            <Chars text="Featured" attr="data-h" />
          </h2>
        </div>

        <div
          ref={view}
          className="absolute inset-0 overflow-x-auto overflow-y-hidden"
        >
          <div
            ref={track}
            className="relative h-full will-change-transform"
            style={{ width: `calc(${W} * var(--ux))` }}
          >
            {/* fillers */}
            {FILL.map((f) => (
              <div
                key={f.seed}
                data-filler
                data-speed={f.speed}
                className="absolute will-change-transform"
                style={{
                  ...pos(f.x, f.y),
                  width: `calc(${f.w} * var(--ux))`,
                  translate: "-50% -50%",
                }}
              >
                <div
                  data-mask
                  className="relative overflow-hidden"
                  style={{ aspectRatio: f.r }}
                >
                  <Image
                    src={img(f.seed, 400, 500)}
                    alt=""
                    fill
                    sizes="(min-width: 768px) 16vw, 30vw"
                    className="object-cover"
                  />
                </div>
              </div>
            ))}

            {/* featured projects: image centred on its curve point */}
            {FEATURED.map(({ x, y, project, index }) => (
              <figure
                key={project.slug}
                data-card
                className="absolute"
                style={{
                  ...pos(x, y),
                  width: "calc(var(--ux) * 1.15)",
                  translate: "-50% calc(var(--ux) * -0.43125 - 2rem)",
                }}
              >
                <Link
                  href={`/components/editorial-project-display`}
                  className="block"
                >
                  <div
                    data-mask
                    className="relative aspect-[4/3] overflow-hidden"
                  >
                    <Image
                      data-img
                      src={img(project.slug, 960, 720)}
                      alt={`${project.title} project preview`}
                      fill
                      sizes="(min-width: 768px) 32vw, 70vw"
                      className="object-cover will-change-transform"
                    />
                  </div>
                  <figcaption className="mt-3 flex flex-col gap-1">
                    <span className="flex items-center gap-2 text-xs">
                      <span
                        data-tag
                        className="bg-(--sky-top) px-2 py-0.5 font-medium text-(--bg)"
                      >
                        {project.tag}
                      </span>
                      <span data-tag className="text-(--ink-soft)">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                    </span>
                    <h3 className="text-lg font-semibold leading-tight tracking-tight md:text-2xl">
                      <Chars text={project.title} attr="data-ch" />
                    </h3>
                    <p className="text-sm text-(--ink-soft)">
                      <Line text={project.lines[0]} />
                      <Line text={project.lines[1]} />
                    </p>
                  </figcaption>
                </Link>
              </figure>
            ))}

            {/* outro CTA: centred where the camera stops */}
            <Link
              href="/components/editorial-project-display"
              className="absolute text-4xl font-semibold tracking-tighter md:text-6xl"
              style={{ ...pos(X1, LAST_Y), translate: "-50% -50%" }}
            >
              <Chars text="All projects →" attr="data-cta" />
            </Link>
          </div>
        </div>
      </section>

      {/* Scroll driver: the sticky section stays pinned while this spacer passes. */}
      <div
        aria-hidden="true"
        className="pointer-events-none"
        style={{ height: `calc(${X1 - X0} * var(--ux) + 70dvh)` }}
      />
    </div>
  );
}
