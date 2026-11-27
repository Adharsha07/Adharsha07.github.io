import { burstEase, burstFlash, burstVectors, clamp01, drawShockwave, randomUnit, smoothstep, type RGB } from "./burst";
import { rng } from "./sphere";

/**
 * One particle form per project, each drawn from the same dotted, glowing vocabulary as the hero sphere but with a
 * shape that says something about the project. Every form condenses from a scattered cloud as its project arrives
 * and bursts radially as the project scrolls away (see burst.ts). Canvas 2D only, a few hundred points each.
 */

export type FormId = "pulse-ring" | "anomaly-graph" | "radar" | "wave-field" | "north-star" | "lattice";

type OverlayArgs = {
  ctx: CanvasRenderingContext2D;
  /** Project a point in form space (before burst) to canvas pixels. */
  project: (x: number, y: number, z: number) => [number, number];
  t: number;
  vis: number; // 0..1, how formed the shape currently is
  color: RGB;
  light: boolean;
  dot: number;
};

type Geometry = {
  base: Float32Array; // formed positions (xyz triples), roughly within the unit sphere
  tint?: Uint8Array; // 1 = accent colour
  edges: number[]; // index pairs, main colour
  faint?: number[]; // index pairs drawn lighter (orbits)
  accentEdges?: number[]; // index pairs in the accent colour
  edgeScale?: number;
  tilt: number; // rotation about x
  spin: (t: number) => number; // rotation about y over time
  /** Animate positions (`cur`, prefilled with `base`) and activity (`act`, 0..1) at time t (seconds). */
  update?: (t: number, base: Float32Array, cur: Float32Array, act: Float32Array) => void;
  overlay?: (o: OverlayArgs) => void;
};

export type FormDraw = {
  cx: number;
  cy: number;
  R: number; // form radius in device pixels
  t: number; // seconds
  arrive: number; // 0 = scattered cloud, 1 = formed
  burst: number; // 0 = formed, 1 = burst apart
  color: RGB;
  accent: RGB;
  highlight: RGB;
  light: boolean;
  dot: number; // base dot radius in device pixels
  glow: number;
  reach: number; // distance to the canvas edge, in radii (burst particles fade before it)
};

const TAU = Math.PI * 2;
const CAM = 4; // perspective camera distance, in form radii
const mod = (a: number, m: number) => ((a % m) + m) % m;
const bump = (x: number, c: number, w: number) => Math.exp(-(((x - c) / w) ** 2));

/** HealthIntel AI: a ring with a heartbeat travelling around it (capacity as a closed loop of beds and staff). */
function pulseRing(): Geometry {
  const U = 48;
  const V = 6;
  const R0 = 0.74;
  const r0 = 0.15;
  const n = U * V;
  const base = new Float32Array(n * 3);
  const phi = new Float32Array(n);
  for (let u = 0; u < U; u++)
    for (let v = 0; v < V; v++) {
      const i = u * V + v;
      const a = (u / U) * TAU;
      const th = (v / V) * TAU;
      const rr = R0 + r0 * Math.cos(th);
      base.set([rr * Math.cos(a), r0 * Math.sin(th), rr * Math.sin(a)], i * 3);
      phi[i] = a;
    }
  const edges: number[] = [];
  for (let u = 0; u < U; u++)
    for (let v = 0; v < V; v++) {
      const i = u * V + v;
      edges.push(i, ((u + 1) % U) * V + v);
      if (u % 4 === 0) edges.push(i, u * V + ((v + 1) % V));
    }
  // One beat, as a function of the distance (radians) behind the travelling head: P wave, QRS complex, T wave.
  const ecg = (d: number) =>
    0.1 * bump(d, 1.05, 0.1) - 0.1 * bump(d, 0.67, 0.035) + 0.64 * bump(d, 0.59, 0.045) - 0.22 * bump(d, 0.51, 0.035) + 0.17 * bump(d, 0.2, 0.08);
  const LIFT = 0.85;
  const SPEED = 1.8;
  return {
    base,
    edges,
    edgeScale: 0.8,
    tilt: 1.02,
    spin: (t) => 0.5 + t * 0.16,
    update(t, b, cur, act) {
      const head = t * SPEED;
      for (let i = 0; i < n; i++) {
        const d = mod(head - phi[i], TAU);
        const e = ecg(d);
        cur[i * 3 + 1] = b[i * 3 + 1] + e * LIFT;
        act[i] = Math.min(1, Math.abs(e) * 2.2 + 0.2 * Math.exp(-d / 0.3));
      }
    },
    // The monitor trace: the last stretch of the beat drawn along the ring's centre line, fading behind the head.
    overlay({ ctx, project, t, vis, color: [r, g, b], dot }) {
      const head = t * SPEED;
      const SEG = 72;
      const SPAN = 1.7;
      ctx.lineWidth = Math.max(1, dot * 0.9);
      ctx.lineCap = "round";
      let [x0, y0] = project(R0 * Math.cos(head), ecg(0) * LIFT, R0 * Math.sin(head));
      for (let s = 1; s <= SEG; s++) {
        const d = (s / SEG) * SPAN;
        const a = head - d;
        const [x1, y1] = project(R0 * Math.cos(a), ecg(d) * LIFT, R0 * Math.sin(a));
        ctx.strokeStyle = `rgba(${r},${g},${b},${(0.85 * vis * (1 - s / SEG)).toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();
        x0 = x1;
        y0 = y1;
      }
    },
  };
}

/** Fraud intelligence platform: clusters of ordinary activity, with outliers flaring in the accent colour. */
function anomalyGraph(): Geometry {
  const rand = rng(41);
  const gauss = () => Math.sqrt(-2 * Math.log(rand() + 1e-9)) * Math.cos(TAU * rand());
  const centres = [
    [-0.46, 0.3, 0.14],
    [0.48, 0.28, -0.2],
    [0.02, -0.42, 0.36],
    [0.12, -0.1, -0.5],
  ];
  const PER = 40;
  const OUT = 9;
  const pts: number[][] = [];
  const cluster: number[] = [];
  centres.forEach((c, ci) => {
    for (let k = 0; k < PER; k++) {
      pts.push([c[0] + gauss() * 0.14, c[1] + gauss() * 0.14, c[2] + gauss() * 0.14]);
      cluster.push(ci);
    }
  });
  const norm = centres.map(([x, y, z]) => {
    const l = Math.hypot(x, y, z);
    return [x / l, y / l, z / l];
  });
  for (let k = 0; k < OUT; k++) {
    let best = randomUnit(rand);
    for (let tries = 0; tries < 24; tries++) {
      const u = randomUnit(rand);
      if (Math.max(...norm.map((c) => c[0] * u[0] + c[1] * u[1] + c[2] * u[2])) < 0.55) {
        best = u;
        break;
      }
    }
    const r = 0.82 + rand() * 0.14;
    pts.push([best[0] * r, best[1] * r, best[2] * r]);
    cluster.push(-1);
  }
  const n = pts.length;
  const base = new Float32Array(pts.flat());
  const tint = new Uint8Array(n);
  for (let i = n - OUT; i < n; i++) tint[i] = 1;
  const d2 = (a: number, b: number) => (pts[a][0] - pts[b][0]) ** 2 + (pts[a][1] - pts[b][1]) ** 2 + (pts[a][2] - pts[b][2]) ** 2;
  const seen = new Set<string>();
  const edges: number[] = [];
  const link = (a: number, b: number, into: number[]) => {
    const key = a < b ? `${a}-${b}` : `${b}-${a}`;
    if (seen.has(key)) return;
    seen.add(key);
    into.push(a, b);
  };
  for (let a = 0; a < n - OUT; a++) {
    const near: number[] = [];
    for (let b = 0; b < n - OUT; b++) if (b !== a && cluster[b] === cluster[a]) near.push(b);
    near.sort((p, q) => d2(a, p) - d2(a, q));
    near.slice(0, 2).forEach((b) => link(a, b, edges));
  }
  // Bridges between neighbouring clusters, through their closest pair of points.
  for (const [ca, cb] of [
    [0, 1],
    [1, 3],
    [3, 2],
    [2, 0],
  ]) {
    let best = [0, 0];
    let bd = Infinity;
    for (let a = 0; a < n - OUT; a++)
      for (let b = 0; b < n - OUT; b++)
        if (cluster[a] === ca && cluster[b] === cb && d2(a, b) < bd) {
          bd = d2(a, b);
          best = [a, b];
        }
    link(best[0], best[1], edges);
  }
  const accentEdges: number[] = [];
  for (let o = n - OUT; o < n; o++) {
    let nb = 0;
    let bd = Infinity;
    for (let b = 0; b < n - OUT; b++)
      if (d2(o, b) < bd) {
        bd = d2(o, b);
        nb = b;
      }
    link(o, nb, accentEdges);
  }
  const phase = Float32Array.from({ length: n }, () => rand() * TAU);
  return {
    base,
    tint,
    edges,
    accentEdges,
    tilt: 0.32,
    spin: (t) => t * 0.2,
    update(t, _b, _cur, act) {
      for (let i = 0; i < n; i++) {
        if (tint[i]) act[i] = 0.2 + 0.8 * Math.max(0, Math.sin(t * 2.1 + phase[i])) ** 4;
        else act[i] = 0.7 * Math.max(0, Math.sin(t * 0.9 + phase[i])) ** 24;
      }
    },
  };
}

/** Sentinel Fraud Intelligence: a triage radar; swept points glow, flagged blips stay lit. */
function radar(): Geometry {
  const rand = rng(57);
  const pts: number[][] = [[0, 0, 0]];
  const kind: number[] = [0]; // 0 = grid, 1 = blip
  const edges: number[] = [];
  for (const r of [0.3, 0.52, 0.74, 0.96]) {
    const m = Math.round((TAU * r) / 0.085);
    const first = pts.length;
    for (let k = 0; k < m; k++) {
      const a = (k / m) * TAU;
      pts.push([r * Math.cos(a), 0, r * Math.sin(a)]);
      kind.push(0);
      edges.push(first + k, first + ((k + 1) % m));
    }
  }
  for (let s = 0; s < 4; s++) {
    const a = (s / 4) * TAU;
    let prev = 0;
    for (const r of [0.13, 0.41, 0.63, 0.85]) {
      pts.push([r * Math.cos(a), 0, r * Math.sin(a)]);
      kind.push(0);
      edges.push(prev, pts.length - 1);
      prev = pts.length - 1;
    }
  }
  const BLIPS = 13;
  const tint: number[] = new Array(pts.length).fill(0);
  for (let k = 0; k < BLIPS; k++) {
    const r = 0.18 + rand() * 0.72;
    const a = rand() * TAU;
    pts.push([r * Math.cos(a), 0, r * Math.sin(a)]);
    kind.push(1);
    tint.push(k < 4 ? 1 : 0);
  }
  const n = pts.length;
  const base = new Float32Array(pts.flat());
  const theta = Float32Array.from(pts, (p) => Math.atan2(p[2], p[0]));
  const SPEED = 1.6;
  return {
    base,
    tint: Uint8Array.from(tint),
    edges,
    edgeScale: 0.75,
    tilt: 1.05,
    spin: (t) => -0.35 + 0.12 * Math.sin(t * 0.3),
    update(t, b, cur, act) {
      const sweep = mod(t * SPEED, TAU);
      for (let i = 0; i < n; i++) {
        const d = mod(sweep - theta[i], TAU);
        if (kind[i] === 1) {
          act[i] = Math.max(Math.exp(-d / 2.4), tint[i] ? 0.3 + 0.2 * Math.sin(t * 3 + i) : 0);
          cur[i * 3 + 1] = b[i * 3 + 1] + act[i] * 0.05;
        } else act[i] = i === 0 ? 0.6 : 0.8 * Math.exp(-d / 0.7);
      }
    },
    overlay({ ctx, project, t, vis, color: [r, g, b], light, dot }) {
      const sweep = mod(t * SPEED, TAU);
      const [cx, cy] = project(0, 0, 0);
      // The beam: a few nested wedges fake a gradient that is brightest at the leading edge.
      for (const [w, a] of [
        [0.75, 0.035],
        [0.42, 0.045],
        [0.18, 0.06],
      ]) {
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        for (let s = 0; s <= 10; s++) {
          const ang = sweep - w + (w * s) / 10;
          const [x, y] = project(0.96 * Math.cos(ang), 0, 0.96 * Math.sin(ang));
          ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fillStyle = `rgba(${r},${g},${b},${(a * vis * (light ? 1.4 : 1)).toFixed(3)})`;
        ctx.fill();
      }
      const [ex, ey] = project(0.96 * Math.cos(sweep), 0, 0.96 * Math.sin(sweep));
      ctx.lineWidth = Math.max(1, dot * 0.7);
      ctx.strokeStyle = `rgba(${r},${g},${b},${(0.6 * vis).toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(ex, ey);
      ctx.stroke();
    },
  };
}

/** Customer-support AI: a field carrying two interfering waves, one conversation from each side. */
function waveField(): Geometry {
  const G = 17;
  const HALF = 0.6; // keeps the near corner inside the form's radius once perspective enlarges it
  const n = G * G;
  const base = new Float32Array(n * 3);
  for (let row = 0; row < G; row++)
    for (let col = 0; col < G; col++) {
      const i = row * G + col;
      base.set([((col / (G - 1)) * 2 - 1) * HALF, 0, ((row / (G - 1)) * 2 - 1) * HALF], i * 3);
    }
  const edges: number[] = [];
  for (let row = 0; row < G; row++) for (let col = 0; col < G - 1; col++) edges.push(row * G + col, row * G + col + 1);
  const A = [-0.38, -0.32];
  const B = [0.4, 0.36];
  const nearest = ([x, z]: number[]) => {
    let best = 0;
    let bd = Infinity;
    for (let i = 0; i < n; i++) {
      const d = (base[i * 3] - x) ** 2 + (base[i * 3 + 2] - z) ** 2;
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
    return best;
  };
  const tint = new Uint8Array(n);
  tint[nearest(A)] = 1;
  tint[nearest(B)] = 1;
  return {
    base,
    tint,
    edges,
    edgeScale: 0.85,
    tilt: 0.62,
    spin: (t) => 0.72 + 0.22 * Math.sin(t * 0.22),
    update(t, b, cur, act) {
      for (let i = 0; i < n; i++) {
        const x = b[i * 3];
        const z = b[i * 3 + 2];
        const ra = Math.hypot(x - A[0], z - A[1]);
        const rb = Math.hypot(x - B[0], z - B[1]);
        const y = 0.13 * Math.sin(5.4 * ra - 2.6 * t) * Math.exp(-0.8 * ra) + 0.11 * Math.sin(4.8 * rb - 2.2 * t + 1.3) * Math.exp(-0.8 * rb);
        cur[i * 3 + 1] = y;
        act[i] = clamp01((y - 0.04) / 0.1);
      }
    },
  };
}

/** Northstar CareOps: an eight-point star with two orbits, its north tip marked in the accent colour. */
function northStar(): Geometry {
  const pts: number[][] = [];
  const edges: number[] = [];
  const faint: number[] = [];
  const tint: number[] = [];
  const add = (p: number[], tinted = 0) => {
    pts.push(p);
    tint.push(tinted);
    return pts.length - 1;
  };
  const tipLen = (k: number) => (k % 2 === 0 ? 0.92 : 0.46);
  const tipAt = (k: number) => {
    const a = Math.PI / 2 + (k * Math.PI) / 4;
    return [Math.cos(a) * tipLen(k), Math.sin(a) * tipLen(k), 0];
  };
  const innerAt = (k: number) => {
    const a = Math.PI / 2 + (k * Math.PI) / 4 + Math.PI / 8;
    return [Math.cos(a) * 0.16, Math.sin(a) * 0.16, 0];
  };
  // Outline: tip, inner corner, next tip ... sampled evenly so long rays carry more points.
  const corners: number[][] = [];
  for (let k = 0; k < 8; k++) corners.push(tipAt(k), innerAt(k));
  const tips: number[] = [];
  const outline: number[] = [];
  corners.forEach((c, ci) => {
    const nx = corners[(ci + 1) % corners.length];
    const len = Math.hypot(nx[0] - c[0], nx[1] - c[1]);
    const m = Math.max(2, Math.round(len / 0.075));
    for (let s = 0; s < m; s++) {
      const f = s / m;
      const idx = add([c[0] + (nx[0] - c[0]) * f, c[1] + (nx[1] - c[1]) * f, 0], ci === 0 && s === 0 ? 1 : 0);
      if (s === 0 && ci % 2 === 0) tips.push(idx);
      outline.push(idx);
    }
  });
  outline.forEach((idx, k) => edges.push(idx, outline[(k + 1) % outline.length]));
  // Spines: raised toward the viewer at the centre, so the star has a bevel when it turns.
  const centre = add([0, 0, 0.16]);
  tips.forEach((tip, k) => {
    const [tx, ty] = tipAt(k);
    let prev = centre;
    const steps = k % 2 === 0 ? 8 : 4;
    for (let s = 1; s < steps; s++) {
      const f = s / steps;
      const idx = add([tx * f, ty * f, 0.16 * (1 - f)]);
      edges.push(prev, idx);
      prev = idx;
    }
    edges.push(prev, tip);
  });
  // Orbits.
  const orbit = (radius: number, count: number, ax: number, az: number) => {
    const first = pts.length;
    const rot = (a: number) => {
      const x = Math.cos(a) * radius;
      const z = Math.sin(a) * radius;
      const y1 = -z * Math.sin(ax);
      const z1 = z * Math.cos(ax);
      return [x * Math.cos(az) - y1 * Math.sin(az), x * Math.sin(az) + y1 * Math.cos(az), z1];
    };
    for (let k = 0; k < count; k++) {
      add(rot((k / count) * TAU));
      faint.push(first + k, first + ((k + 1) % count));
    }
    return rot;
  };
  const orbitA = orbit(1.02, 46, 1.25, 0.32);
  const orbitB = orbit(0.8, 36, -1.1, -0.5);
  const sats = [add(orbitA(0)), add(orbitA(Math.PI)), add(orbitB(1))];
  return {
    base: new Float32Array(pts.flat()),
    tint: Uint8Array.from(tint),
    edges,
    faint,
    tilt: 0.12,
    spin: (t) => 0.5 * Math.sin(t * 0.32),
    update(t, _b, cur, act) {
      const place = (idx: number, p: number[]) => cur.set(p, idx * 3);
      place(sats[0], orbitA(t * 0.8));
      place(sats[1], orbitA(t * 0.8 + Math.PI));
      place(sats[2], orbitB(-t * 1.1 + 1));
      for (const s of sats) act[s] = 1;
      tips.forEach((tip, k) => {
        act[tip] = Math.max(0, Math.sin(t * 1.4 - k * (TAU / 8))) ** 8;
      });
      act[tips[0]] = Math.max(act[tips[0]], 0.45 + 0.35 * Math.sin(t * 2.2));
      act[centre] = 0.5;
    },
  };
}

/** Evidence shopping assistant: a lattice of evidence; a filter plane sweeps it and the matching block holds. */
function lattice(): Geometry {
  const N = 5;
  const HALF = 0.56;
  const n = N * N * N;
  const base = new Float32Array(n * 3);
  const tint = new Uint8Array(n);
  const id = (i: number, j: number, k: number) => (i * N + j) * N + k;
  for (let i = 0; i < N; i++)
    for (let j = 0; j < N; j++)
      for (let k = 0; k < N; k++) {
        const c = (q: number) => ((q / (N - 1)) * 2 - 1) * HALF;
        base.set([c(i), c(j), c(k)], id(i, j, k) * 3);
        if (i >= 3 && j <= 1 && k >= 3) tint[id(i, j, k)] = 1;
      }
  const edges: number[] = [];
  for (let i = 0; i < N; i++)
    for (let j = 0; j < N; j++)
      for (let k = 0; k < N; k++) {
        if (i < N - 1) edges.push(id(i, j, k), id(i + 1, j, k));
        if (j < N - 1) edges.push(id(i, j, k), id(i, j + 1, k));
        if (k < N - 1) edges.push(id(i, j, k), id(i, j, k + 1));
      }
  return {
    base,
    tint,
    edges,
    edgeScale: 0.6,
    tilt: 0.52,
    spin: (t) => 0.78 + t * 0.22,
    update(t, b, _cur, act) {
      const plane = Math.sin(t * 0.85) * 1.05; // along the cube's diagonal
      for (let i = 0; i < n; i++) {
        const s = (b[i * 3] + b[i * 3 + 1] + b[i * 3 + 2]) / Math.sqrt(3);
        const lit = Math.max(0, 1 - Math.abs(s - plane) / 0.17) * 0.85;
        act[i] = tint[i] ? Math.max(lit, 0.35 + 0.25 * Math.sin(t * 2.4)) : lit;
      }
    },
  };
}

const FORMS: Record<FormId, () => Geometry> = {
  "pulse-ring": pulseRing,
  "anomaly-graph": anomalyGraph,
  radar,
  "wave-field": waveField,
  "north-star": northStar,
  lattice,
};

const BUCKETS = 6;
const LEVELS = 10;

export class ParticleForm {
  private g: Geometry;
  private n: number;
  private scatter: Float32Array;
  private burstV: Float32Array;
  private cur: Float32Array;
  private act: Float32Array;
  private px: Float32Array;
  private py: Float32Array;
  private pz: Float32Array;
  private key: Int16Array;
  private order: Int16Array;
  private counts = new Int32Array(2 * BUCKETS * LEVELS + 1);
  private starts = new Int32Array(2 * BUCKETS * LEVELS + 1);
  private fillPos = new Int32Array(2 * BUCKETS * LEVELS + 1);

  constructor(id: FormId, seed = 3) {
    this.g = FORMS[id]();
    this.n = this.g.base.length / 3;
    const rand = rng(seed + id.length * 97);
    this.scatter = new Float32Array(this.n * 3);
    for (let i = 0; i < this.n; i++) {
      const [ux, uy, uz] = randomUnit(rand);
      const d = 1.7 + rand() * 1.7;
      this.scatter.set([ux * d, uy * d, uz * d], i * 3);
    }
    this.burstV = burstVectors(this.g.base, rand, [0.9, 2.3]);
    this.cur = new Float32Array(this.n * 3);
    this.act = new Float32Array(this.n);
    this.px = new Float32Array(this.n);
    this.py = new Float32Array(this.n);
    this.pz = new Float32Array(this.n);
    this.key = new Int16Array(this.n);
    this.order = new Int16Array(this.n);
  }

  draw(ctx: CanvasRenderingContext2D, o: FormDraw) {
    const { g, n, cur, act, px, py, pz } = this;
    cur.set(g.base);
    act.fill(0);
    g.update?.(o.t, g.base, cur, act);

    const k = o.arrive;
    const b = o.burst;
    const e = burstEase(b);
    const rY = g.spin(o.t);
    const cY = Math.cos(rY);
    const sY = Math.sin(rY);
    const cX = Math.cos(g.tilt);
    const sX = Math.sin(g.tilt);
    // Rotate (y, then x), then a mild perspective so the front of a form reads nearer.
    const toScreen = (x: number, y: number, z: number, i: number) => {
      const x1 = x * cY + z * sY;
      const z1 = -x * sY + z * cY;
      const y2 = y * cX - z1 * sX;
      const z2 = y * sX + z1 * cX;
      const s = CAM / Math.max(CAM * 0.4, CAM - z2);
      px[i] = o.cx + x1 * o.R * s;
      py[i] = o.cy - y2 * o.R * s;
      pz[i] = z2;
    };
    for (let i = 0; i < n; i++) {
      const j = i * 3;
      // Condense from the scattered cloud, then burst outward along each point's own direction.
      toScreen(
        this.scatter[j] + (cur[j] - this.scatter[j]) * k + this.burstV[j] * e,
        this.scatter[j + 1] + (cur[j + 1] - this.scatter[j + 1]) * k + this.burstV[j + 1] * e,
        this.scatter[j + 2] + (cur[j + 2] - this.scatter[j + 2]) * k + this.burstV[j + 2] * e,
        i,
      );
    }
    const [r, gg, bb] = o.color;
    const formed = k * (1 - smoothstep(0, 0.3, b));

    // Glow behind the form, flaring at the moment it bursts.
    const glowA = o.glow * (k * Math.pow(1 - b, 1.5) + 0.8 * burstFlash(b)) * (o.light ? 0.5 : 1);
    if (glowA > 0.01) {
      const grad = ctx.createRadialGradient(o.cx, o.cy, 0, o.cx, o.cy, o.R * 1.4);
      grad.addColorStop(0, `rgba(${r},${gg},${bb},${(0.14 * glowA).toFixed(3)})`);
      grad.addColorStop(0.45, `rgba(${r},${gg},${bb},${(0.07 * glowA).toFixed(3)})`);
      grad.addColorStop(1, `rgba(${r},${gg},${bb},0)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(o.cx, o.cy, o.R * 1.4, 0, TAU);
      ctx.fill();
    }
    drawShockwave(ctx, o.cx, o.cy, o.R * 0.95, b, o.color, o.light, o.dot * 0.9);

    // Edges, in two batched passes (back, then front), snapping first when the form bursts.
    const ef = smoothstep(0.55, 1, k) * (1 - smoothstep(0, 0.28, b)) * (g.edgeScale ?? 1) * (o.light ? 0.34 : 0.26);
    if (ef > 0.005) {
      ctx.lineWidth = Math.max(0.6, o.dot * 0.42);
      const stroke = (list: number[] | undefined, [cr, cg, cb]: RGB, alpha: number) => {
        if (!list?.length) return;
        for (const front of [false, true]) {
          ctx.beginPath();
          for (let q = 0; q < list.length; q += 2) {
            const a = list[q];
            const c = list[q + 1];
            if (pz[a] + pz[c] > 0 !== front) continue;
            ctx.moveTo(px[a], py[a]);
            ctx.lineTo(px[c], py[c]);
          }
          ctx.strokeStyle = `rgba(${cr},${cg},${cb},${Math.min(1, alpha * (front ? 1 : 0.4)).toFixed(3)})`;
          ctx.stroke();
        }
      };
      stroke(g.edges, o.color, ef);
      stroke(g.faint, o.color, ef * 0.45);
      stroke(g.accentEdges, o.accent, ef * 1.6);
    }

    if (g.overlay && formed > 0.01)
      g.overlay({
        ctx,
        project: (x, y, z) => {
          const x1 = x * cY + z * sY;
          const z1 = -x * sY + z * cY;
          const y2 = y * cX - z1 * sX;
          const s = CAM / Math.max(CAM * 0.4, CAM - (y * sX + z1 * cX));
          return [o.cx + x1 * o.R * s, o.cy - y2 * o.R * s];
        },
        t: o.t,
        vis: formed,
        color: o.color,
        light: o.light,
        dot: o.dot,
      });

    // Dots, batched by colour class × depth bucket × alpha level (one fill per non-empty group).
    const life = 1 - 0.6 * smoothstep(0.5, 1, b);
    const counts = this.counts;
    counts.fill(0);
    const SKIP = counts.length - 1;
    for (let i = 0; i < n; i++) {
      const f = clamp01((pz[i] + 1) / 2);
      const d = Math.hypot(px[i] - o.cx, py[i] - o.cy) / o.R;
      const a = (0.22 + 0.78 * f) * Math.max(0.2, k) * life * (1 - smoothstep(o.reach * 0.66, o.reach, d));
      const level = Math.min(LEVELS - 1, Math.round(a * (LEVELS - 1)));
      const key = level <= 0 ? SKIP : ((g.tint?.[i] ?? 0) * BUCKETS + Math.min(BUCKETS - 1, Math.floor(f * BUCKETS))) * LEVELS + level;
      this.key[i] = key;
      counts[key]++;
    }
    // Counting sort of point indices by group.
    const { starts, fillPos } = this;
    let acc = 0;
    for (let q = 0; q < counts.length; q++) {
      starts[q] = acc;
      fillPos[q] = acc;
      acc += counts[q];
    }
    for (let i = 0; i < n; i++) this.order[fillPos[this.key[i]]++] = i;
    const [hr, hg, hb] = o.highlight;
    const [ar, ag, ab] = o.accent;
    for (let q = 0; q < SKIP; q++) {
      if (!counts[q]) continue;
      const level = q % LEVELS;
      const bucket = Math.floor(q / LEVELS) % BUCKETS;
      const accent = q >= BUCKETS * LEVELS;
      const f = (bucket + 0.5) / BUCKETS;
      const mix = bucket === BUCKETS - 1 ? 0.4 : 0;
      const [cr, cg, cb] = accent ? [ar, ag, ab] : [r, gg, bb];
      ctx.fillStyle = `rgb(${Math.round(cr + (hr - cr) * mix)},${Math.round(cg + (hg - cg) * mix)},${Math.round(cb + (hb - cb) * mix)})`;
      ctx.globalAlpha = level / (LEVELS - 1);
      const rad = o.dot * (accent ? 1.25 : 1) * (0.55 + 0.7 * f);
      ctx.beginPath();
      for (let s = starts[q]; s < starts[q] + counts[q]; s++) {
        const i = this.order[s];
        ctx.moveTo(px[i] + rad, py[i]);
        ctx.arc(px[i], py[i], rad, 0, TAU);
      }
      ctx.fill();
    }

    // Activity: lit points get a soft glow and a bright core, in a few batched intensity levels.
    const litVis = formed * (o.light ? 0.75 : 1);
    if (litVis > 0.02) {
      const core = `rgb(${Math.round(r + (hr - r) * 0.7)},${Math.round(gg + (hg - gg) * 0.7)},${Math.round(bb + (hb - bb) * 0.7)})`;
      for (let lv = 1; lv <= 4; lv++) {
        const lo = lv / 4 - 0.25;
        const hi = lv / 4;
        const amount = (lo + hi) / 2;
        ctx.beginPath();
        let any = false;
        const halo = o.dot * (2.6 + 1.6 * amount);
        for (let i = 0; i < n; i++) {
          if (act[i] <= Math.max(0.06, lo) || act[i] > hi) continue;
          any = true;
          ctx.moveTo(px[i] + halo, py[i]);
          ctx.arc(px[i], py[i], halo, 0, TAU);
        }
        if (!any) continue;
        ctx.fillStyle = `rgb(${r},${gg},${bb})`;
        ctx.globalAlpha = 0.16 * amount * litVis * (o.light ? 0.6 : 1);
        ctx.fill();
        ctx.beginPath();
        const rc = o.dot * (0.8 + 0.55 * amount);
        for (let i = 0; i < n; i++) {
          if (act[i] <= Math.max(0.06, lo) || act[i] > hi) continue;
          ctx.moveTo(px[i] + rc, py[i]);
          ctx.arc(px[i], py[i], rc, 0, TAU);
        }
        ctx.fillStyle = core;
        ctx.globalAlpha = Math.min(1, (0.35 + 0.65 * amount) * litVis);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }
}
