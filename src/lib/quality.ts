/**
 * Render quality tiers. The scene is built for an average phone first: no
 * post-processing, a few real lights and procedural geometry. "high" adds
 * resolution, antialiasing, carved-relief bump maps, moon and sun shadows and
 * more particles. "off" skips WebGL entirely and keeps the painted poster.
 *
 * Override for testing with ?quality=high|low|off.
 */

export type Tier = "high" | "low" | "off";

export type Quality = {
  tier: Exclude<Tier, "off">;
  /** Device pixel ratio cap before the frame-time governor adjusts it. */
  maxDpr: number;
  /** MSAA, applied only below 1.5× pixel density (dense screens don't need it). */
  antialias: boolean;
  /** Carved reliefs catch the torchlight. */
  bump: boolean;
  /** Moon and sun cast shadows (one shadow map, updated only when the light moves). */
  shadows: boolean;
  /** Dust and sand grains around the camera. */
  particles: number;
  stars: number;
  /** Point lights shared among the nearest torches. */
  torchLights: number;
  duneSegments: number;
  textureSize: number;
  /** Photographed textures' size (see scene/images.ts). */
  imageSize: 2048 | 1024;
  /** Sand grains per door when its slab crumbles (one draw call each). */
  crumbleGrains: number;
  /** Cell size of the sculpted statues, relative to the high tier (larger is coarser). */
  sculpt: number;
};

export const QUALITY: Record<Quality["tier"], Quality> = {
  high: {
    tier: "high",
    maxDpr: 1.75,
    antialias: true,
    bump: true,
    shadows: true,
    particles: 1400,
    stars: 2400,
    torchLights: 3,
    duneSegments: 160,
    textureSize: 1024,
    imageSize: 2048,
    crumbleGrains: 40_000,
    sculpt: 1,
  },
  low: {
    tier: "low",
    maxDpr: 1.25,
    antialias: false,
    bump: false,
    shadows: false,
    particles: 500,
    stars: 1100,
    torchLights: 2,
    duneSegments: 96,
    textureSize: 512,
    imageSize: 1024,
    crumbleGrains: 10_000,
    sculpt: 1.7,
  },
};

type NavigatorHints = Navigator & {
  deviceMemory?: number;
  connection?: { saveData?: boolean };
};

function webglRenderer(): string | null {
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
    if (!gl) return null;
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const name = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "unknown";
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return name;
  } catch {
    return null;
  }
}

/** Pick a tier from the device's hints. Client only. */
export function detectTier(): Tier {
  const forced = new URLSearchParams(window.location.search).get("quality");
  if (forced === "high" || forced === "low" || forced === "off") return forced;

  const nav = navigator as NavigatorHints;
  if (nav.connection?.saveData) return "off";

  const renderer = webglRenderer();
  if (renderer === null) return "off";
  // Software rasterisers can't hold a frame rate; keep the scene but at the low tier.
  if (/swiftshader|llvmpipe|software/i.test(renderer)) return "low";

  const cores = nav.hardwareConcurrency ?? 4;
  const memory = nav.deviceMemory ?? 4;
  const coarse = window.matchMedia("(pointer: coarse)").matches;
  const smallScreen = Math.min(window.screen.width, window.screen.height) < 600;
  if (cores <= 4 || memory <= 4 || (coarse && smallScreen)) return "low";
  return "high";
}
