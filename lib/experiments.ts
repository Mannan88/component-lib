export type ExperimentCategory = "shader" | "GLSL" | "physics" | "particles" | "misc" | "3D";

export type Experiment = {
  slug: string;
  title: string;
  description: string;
  category: ExperimentCategory;
  tech: string[];
  date: string;
  thumbnail?: string;
};

export const experiments: Experiment[] = [
  {
    slug: "uv-basics",
    title: "UV Coordinate Basics",
    description: "Visualizing & Animating uv.x/uv.y in GLSL with mouse interaction.",
    category: "shader",
    tech: ["Three.js", "GLSL"],
    date: "2026-08-20",
    thumbnail:"/shader-thumbnail.png"
  },
  {
    slug: "noise",
    title: "Noise Function",
    description: "Visualizing and Animating noise using noise functions.",
    category: "shader",
    tech: ["Three.js", "Noise"],
    date: "2026-08-22",
    thumbnail:"/noise-thumbnail.png"
  },
  {
    slug: "noise-uv",
    title: "Noise Function added to UV Co-ords",
    description: "Visualizing and Animating UV co-ords using noise functions.",
    category: "shader",
    tech: ["Three.js", "GLSL","Noise"],
    date: "2026-08-26",
     thumbnail:"/noise-uv-thumbnail.png"
  },
  {
    slug: "liquid-img",
    title: "Liquid Distortion of Image",
    description: "Applying Distortion to Image using GLSL.",
    category: "shader",
    tech: ["Three.js", "GLSL"],
    date: "2026-08-30",
     thumbnail:"/liquid-img-thumbnail.png"
  },
  {
    slug: "chrome-sphere",
    title: "Chrome Sphere with Noise",
    description: "Animating Chrome Sphere using Noise function.",
    category: "3D",
    tech: ["Three.js", "Chrome","Noise"],
    date: "2026-08-30",
     thumbnail:"/chrome-sphere.png"
  },
  {
    slug: "ascii-sphere",
    title: "ASCII Sphere",
    description: "Sphere made of ASCII letters, made interactable",
    category: "3D",
    tech: ["Three.js", "ASCII","GLSL"],
    date: "2026-08-30",
    thumbnail:"/ascii-sphere.png"
    },
  {
    slug: "ascii-sky",
    title: "ASCII Sky",
    description: "Procedural ASCII clouds drifting across a dithered sky.",
    category: "shader",
    tech: ["Three.js", "GLSL", "ASCII", "Noise"],
    date: "2026-12-01",
    thumbnail: "/ascii-sky-thumbnail.png",
  },
  {
    slug: "sketch-trail",
    title: "Sketch Trail",
    description: "Sketch-like trails that follow movement, rendered in GLSL.",
    category: "GLSL",
    tech: ["GLSL"],
    date: "2026-12-03",
    thumbnail: "/sketch-trail-thumbnail.png",
  },
  {
    slug: "svg-to-3d",
    title: "SVG to 3D",
    description: "Convert 2D SVG artwork into extruded 3D geometry.",
    category: "3D",
    tech: ["Three.js", "SVG"],
    date: "2026-12-05",
    thumbnail:"/svg-to-three-d-thumbnail.png"
  },
  {
    slug: "editorial-project-display",
    title: "Editorial Project Display",
    description:
      "Scroll-driven editorial showcase that travels a horizontal project path.",
    category: "misc",
    tech: ["React", "GSAP", "ScrollTrigger"],
    date: "2026-12-05",
    thumbnail:"/editorial-thumbnail.png"
  },
  {
    slug: "pixel-divider",
    title: "Pixel Divider",
    description:
      "Scroll-driven pixel wipe that sweeps between two colour fields.",
    category: "misc",
    tech: ["React", "Canvas"],
    date: "2026-12-05",
    thumbnail: "/pixel-divider-thumbnail.png",
  },
];

export function getExperiment(slug: string) {
  return experiments.find((e) => e.slug === slug);
}
