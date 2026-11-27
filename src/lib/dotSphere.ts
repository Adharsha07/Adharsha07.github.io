import { burstEase, burstFlash, burstVectors, drawShockwave, smoothstep, type RGB } from "./burst";
import { buildSphere, rng } from "./sphere";

/**
 * Lightweight Canvas 2D renderer for the dotted, glowing sphere (no Three.js): used for the phone hero and for
 * the custom cursor. Same Fibonacci geometry as the WebGL scene, so every version reads as one object.
 */

export type { RGB };

export function hexToRgb(hex: string, fallback: RGB = [70, 227, 255]): RGB {
  const h = hex.trim().replace("#", "");
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h.slice(0, 6);
  if (!/^[0-9a-f]{6}$/i.test(full)) return fallback;
  return [parseInt(full.slice(0, 2), 16), parseInt(full.slice(2, 4), 16), parseInt(full.slice(4, 6), 16)];
}

export type DrawOpts = {
  cx: number;
  cy: number;
  R: number; // radius in device pixels
  rotY: number;
  rotX: number;
  intro: number; // 0 = scattered cloud, 1 = sphere
  burst: number; // 0 = sphere, 1 = burst apart (scroll)
  color: RGB;
  highlight: RGB; // front-most dots lean toward this
  light: boolean;
  dot: number; // base dot radius in device pixels
  edgeAlpha: number; // 0 disables edges
  glow: number; // 0..1
  /** Distance from the centre, in radii, where the canvas edge is: burst particles fade out before it. */
  reach?: number;
};

const BUCKETS = 6;

export class DotSphere {
  private n: number;
  private base: Float32Array;
  private scatter: Float32Array;
  private burstV: Float32Array;
  private edges: Uint16Array;
  private px: Float32Array;
  private py: Float32Array;
  private pz: Float32Array;

  constructor({ count, edges = true, seed = 7 }: { count: number; edges?: boolean; seed?: number }) {
    const s = buildSphere({ count, neighbours: edges ? 3 : 1, seed });
    this.n = s.nodes.length;
    this.base = new Float32Array(this.n * 3);
    this.scatter = new Float32Array(this.n * 3);
    s.nodes.forEach((p, i) => {
      this.base.set([p.x, p.y, p.z], i * 3);
      this.scatter.set(p.scatter, i * 3);
    });
    this.burstV = burstVectors(this.base, rng(seed * 31 + 5), [1.2, 3.4]);
    this.edges = new Uint16Array(edges ? s.edges.flat() : []);
    this.px = new Float32Array(this.n);
    this.py = new Float32Array(this.n);
    this.pz = new Float32Array(this.n);
  }

  draw(ctx: CanvasRenderingContext2D, o: DrawOpts) {
    const k = o.intro;
    const b = o.burst;
    const e = burstEase(b);
    const cyR = Math.cos(o.rotY);
    const syR = Math.sin(o.rotY);
    const cxR = Math.cos(o.rotX);
    const sxR = Math.sin(o.rotX);
    for (let i = 0; i < this.n; i++) {
      const j = i * 3;
      // Condense from the scattered cloud, then burst outward along each point's own direction.
      const x = this.scatter[j] + (this.base[j] - this.scatter[j]) * k + this.burstV[j] * e;
      const y = this.scatter[j + 1] + (this.base[j + 1] - this.scatter[j + 1]) * k + this.burstV[j + 1] * e;
      const z = this.scatter[j + 2] + (this.base[j + 2] - this.scatter[j + 2]) * k + this.burstV[j + 2] * e;
      const x1 = x * cyR + z * syR;
      const z1 = -x * syR + z * cyR;
      const y2 = y * cxR - z1 * sxR;
      const z2 = y * sxR + z1 * cxR;
      this.px[i] = o.cx + x1 * o.R;
      this.py[i] = o.cy - y2 * o.R;
      this.pz[i] = Math.max(-1, Math.min(1, z2));
    }
    const [r, g, bl] = o.color;
    const rgba = (a: number) => `rgba(${r},${g},${bl},${a.toFixed(3)})`;

    // Halo: soft fill plus a bright rim at the silhouette, like the reference. It flashes as the sphere bursts.
    const haloK = k * (Math.pow(1 - b, 1.5) + 0.9 * burstFlash(b));
    if (o.glow > 0 && haloK > 0.01) {
      const gR = o.R * 1.55;
      const grad = ctx.createRadialGradient(o.cx, o.cy, 0, o.cx, o.cy, gR);
      const a = o.glow * Math.min(1.6, haloK) * (o.light ? 0.55 : 1);
      grad.addColorStop(0, rgba(0.1 * a));
      grad.addColorStop(0.5, rgba(0.07 * a));
      grad.addColorStop(0.6, rgba(0.2 * a));
      grad.addColorStop(0.645, rgba(Math.min(1, 0.46 * a)));
      grad.addColorStop(0.7, rgba(0.16 * a));
      grad.addColorStop(1, rgba(0));
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(o.cx, o.cy, gR, 0, Math.PI * 2);
      ctx.fill();
    }
    if (o.glow > 0) drawShockwave(ctx, o.cx, o.cy, o.R, b, o.color, o.light, o.dot * 0.9);

    // Edges: front and back in two batched paths. They snap first when the sphere bursts.
    if (o.edgeAlpha > 0 && this.edges.length) {
      const fade = Math.max(0, Math.min(1, (k - 0.6) / 0.4)) * (1 - smoothstep(0, 0.28, b));
      if (fade > 0.01) {
        ctx.lineWidth = Math.max(0.6, o.dot * 0.45);
        for (const front of [false, true]) {
          ctx.beginPath();
          for (let ei = 0; ei < this.edges.length; ei += 2) {
            const a = this.edges[ei];
            const c = this.edges[ei + 1];
            if (this.pz[a] + this.pz[c] > 0 !== front) continue;
            ctx.moveTo(this.px[a], this.py[a]);
            ctx.lineTo(this.px[c], this.py[c]);
          }
          ctx.strokeStyle = rgba(o.edgeAlpha * fade * (front ? 1 : 0.3));
          ctx.stroke();
        }
      }
    }

    const [hr, hg, hb] = o.highlight;
    const shade = (f: number) => {
      const mix = f > 0.8 ? 0.45 : 0; // the front-most dots lean toward the highlight colour
      return `rgb(${Math.round(r + (hr - r) * mix)},${Math.round(g + (hg - g) * mix)},${Math.round(bl + (hb - bl) * mix)})`;
    };

    if (b < 0.002) {
      // Formed: dots bucketed by depth so each bucket is one fill call.
      for (let bk = 0; bk < BUCKETS; bk++) {
        const f = (bk + 0.5) / BUCKETS; // 0 = back, 1 = front
        const rad = o.dot * (0.5 + 0.75 * f);
        ctx.globalAlpha = (0.14 + 0.86 * f) * Math.max(0.25, k);
        ctx.fillStyle = shade(f);
        ctx.beginPath();
        for (let i = 0; i < this.n; i++) {
          const fi = (this.pz[i] + 1) / 2;
          if (Math.min(BUCKETS - 1, Math.floor(fi * BUCKETS)) !== bk) continue;
          ctx.moveTo(this.px[i] + rad, this.py[i]);
          ctx.arc(this.px[i], this.py[i], rad, 0, Math.PI * 2);
        }
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      return;
    }

    // Bursting: each particle fades by its own distance, so none is cut off at the canvas edge.
    const reach = o.reach ?? 1.7;
    const life = 1 - 0.55 * smoothstep(0.55, 1, b);
    for (let bk = 0; bk < BUCKETS; bk++) {
      const f = (bk + 0.5) / BUCKETS;
      const rad = o.dot * (0.5 + 0.75 * f);
      ctx.fillStyle = shade(f);
      for (let i = 0; i < this.n; i++) {
        const fi = (this.pz[i] + 1) / 2;
        if (Math.min(BUCKETS - 1, Math.floor(fi * BUCKETS)) !== bk) continue;
        const d = Math.hypot(this.px[i] - o.cx, this.py[i] - o.cy) / o.R;
        const a = (0.14 + 0.86 * f) * Math.max(0.25, k) * life * (1 - smoothstep(reach * 0.68, reach, d));
        if (a < 0.01) continue;
        ctx.globalAlpha = a;
        ctx.beginPath();
        ctx.arc(this.px[i], this.py[i], rad, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }
}

export const easeOutCubic = (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
