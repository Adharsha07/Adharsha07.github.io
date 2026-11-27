/**
 * The radial burst shared by every particle form on the page (the hero sphere and the six project forms):
 * each point flies outward along its own direction from the centre, at its own speed, so a shape reads as
 * bursting apart rather than drifting away. Scroll drives the progress `b` (0 = formed, 1 = fully released).
 */

export type RGB = [number, number, number];

export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

export function smoothstep(e0: number, e1: number, x: number) {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
}

export function randomUnit(rand: () => number): [number, number, number] {
  const u = rand() * 2 - 1;
  const th = rand() * Math.PI * 2;
  const r = Math.sqrt(1 - u * u);
  return [r * Math.cos(th), u, r * Math.sin(th)];
}

/**
 * Per-point burst offsets for formed positions `base` (xyz triples, roughly inside the unit sphere).
 * `reach` is the travel range in radii; a little random spread keeps the release from looking like a lathe.
 */
export function burstVectors(base: Float32Array, rand: () => number, reach: [number, number] = [1.4, 4]): Float32Array {
  const n = base.length / 3;
  const out = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const j = i * 3;
    let x = base[j];
    let y = base[j + 1];
    let z = base[j + 2];
    const len = Math.hypot(x, y, z);
    const [ux, uy, uz] = randomUnit(rand);
    if (len < 0.12) {
      x = ux;
      y = uy;
      z = uz;
    } else {
      x /= len;
      y /= len;
      z /= len;
    }
    const speed = reach[0] + rand() * (reach[1] - reach[0]);
    out[j] = x * speed + ux * 0.4;
    out[j + 1] = y * speed + uy * 0.4;
    out[j + 2] = z * speed + uz * 0.4;
  }
  return out;
}

/** Displacement over the burst: a fast release that slows as the particles fly out. */
export const burstEase = (b: number) => 1 - Math.pow(1 - clamp01(b), 2.4);

/** A brief brightening at the moment of release. */
export const burstFlash = (b: number) => (b > 0 && b < 0.3 ? Math.sin((Math.PI * b) / 0.3) : 0);

/** Expanding shockwave: two thin rings in screen space, fading as they grow. */
export function drawShockwave(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  R: number,
  b: number,
  [r, g, bl]: RGB,
  light: boolean,
  width: number,
) {
  if (b <= 0.01 || b >= 0.97) return;
  const e = burstEase(b);
  const fade = Math.pow(1 - b, 1.3) * (light ? 0.4 : 0.6);
  for (const [lag, k] of [
    [0, 1],
    [0.22, 0.45],
  ] as const) {
    const ee = burstEase(Math.max(0, b - lag));
    if (ee <= 0) continue;
    ctx.lineWidth = Math.max(0.75, width * (1.5 - e));
    ctx.strokeStyle = `rgba(${r},${g},${bl},${(fade * k).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(cx, cy, R * (1.02 + 1.5 * ee), 0, Math.PI * 2);
    ctx.stroke();
  }
}
