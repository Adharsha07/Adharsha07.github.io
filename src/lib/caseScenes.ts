import type { SceneId } from "@/content/caseStudies";
import type { RGB } from "./burst";
import { rng } from "./sphere";

/**
 * Hero graphics for the experience case studies, one per company (Canvas 2D, no Three.js):
 * - neural (HCA): a tilted knowledge disc; documents feed embeddings, agents and a core, violet and cyan.
 * - risk (Fiserv): a transaction network over a perspective floor; blue flows, amber risk flags.
 * - cloud (LA County): isometric service blocks; packets pass ingestion, a quality gate, storage and APIs.
 * - logistics (UPS): a hub network with arcing shipments above a forecast band, gold.
 * - analytics (Apollo): floating dashboard panels fed by data particles, teal.
 * Each scene is built once (seeded, so it renders the same every time) and drawn per frame.
 */

export type SceneColors = { a: RGB; b: RGB; paper: RGB; light: boolean };
export type Scene = (ctx: CanvasRenderingContext2D, w: number, h: number, t: number, px: number, py: number, c: SceneColors) => void;

const TAU = Math.PI * 2;
const rgba = ([r, g, b]: RGB, a: number) => `rgba(${r},${g},${b},${Math.max(0, Math.min(1, a)).toFixed(3)})`;
const mix = (p: RGB, q: RGB, k: number): RGB => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, p[2] + (q[2] - p[2]) * k].map(Math.round) as RGB;
const ease = (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);

function camera(cx: number, cy: number, scale: number, rotY: number, rotX: number, dist = 4) {
  const cY = Math.cos(rotY);
  const sY = Math.sin(rotY);
  const cX = Math.cos(rotX);
  const sX = Math.sin(rotX);
  return (x: number, y: number, z: number): [number, number, number, number] => {
    const x1 = x * cY + z * sY;
    const z1 = -x * sY + z * cY;
    const y2 = y * cX - z1 * sX;
    const z2 = y * sX + z1 * cX;
    const s = dist / Math.max(0.6, dist - z2);
    return [cx + x1 * scale * s, cy - y2 * scale * s, z2, s];
  };
}

function glow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, c: RGB, a: number) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(c, a));
  g.addColorStop(1, rgba(c, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

/* ---------- HCA: knowledge disc ---------- */
function neural(): Scene {
  const r = rng(11);
  type N = { x: number; y: number; z: number; ring: number };
  const nodes: N[] = [];
  const ring = (count: number, rad: number, k: number, jitter: number) => {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * TAU + r() * 0.2;
      const rr = rad * (1 + (r() - 0.5) * jitter);
      nodes.push({ x: Math.cos(a) * rr, y: (r() - 0.5) * 0.08, z: Math.sin(a) * rr, ring: k });
    }
  };
  ring(40, 1, 0, 0.12); // documents
  ring(26, 0.64, 1, 0.1); // embeddings
  ring(9, 0.32, 2, 0.05); // agents and tools
  const dust = Array.from({ length: 260 }, () => {
    const a = r() * TAU;
    const rad = 0.15 + Math.sqrt(r()) * 1.15;
    return { x: Math.cos(a) * rad, y: (r() - 0.5) * 0.25 * (1.2 - rad * 0.5), z: Math.sin(a) * rad, s: r() };
  });
  const nearest = (i: number, ringK: number, k: number) =>
    nodes
      .map((n, j) => ({ j, d: n.ring === ringK ? (n.x - nodes[i].x) ** 2 + (n.z - nodes[i].z) ** 2 : Infinity }))
      .sort((p, q) => p.d - q.d)
      .slice(0, k)
      .map((o) => o.j);
  const edges: [number, number][] = [];
  nodes.forEach((n, i) => {
    if (n.ring === 0) nearest(i, 1, 2).forEach((j) => edges.push([i, j]));
    if (n.ring === 1) nearest(i, 2, 1).forEach((j) => edges.push([i, j]));
  });
  const CORE = -1;
  type Sig = { path: number[]; t: number; speed: number };
  const sigs: Sig[] = [];
  let lastSpawn = 0;
  let coreHit = 0;
  return (ctx, w, h, t, px, py, c) => {
    const cam = camera(w * 0.5, h * 0.52, Math.min(w, h) * 0.42, t * 0.12 + px * 0.25, 0.95 + py * 0.12);
    const P = nodes.map((n) => cam(n.x, n.y, n.z));
    const core = cam(0, 0, 0);
    ctx.globalCompositeOperation = c.light ? "source-over" : "lighter";
    for (const d of dust) {
      const [x, y, z] = cam(d.x, d.y, d.z);
      ctx.fillStyle = rgba(d.s > 0.5 ? c.a : c.b, (0.12 + 0.25 * (z + 1) / 2) * (0.5 + 0.5 * Math.sin(t * 1.3 + d.s * 40)));
      ctx.fillRect(x, y, 1.6, 1.6);
    }
    ctx.lineWidth = 1;
    for (const [i, j] of edges) {
      const z = (P[i][2] + P[j][2]) / 2;
      ctx.strokeStyle = rgba(nodes[i].ring === 0 ? c.a : c.b, 0.08 + 0.14 * (z + 1) / 2);
      ctx.beginPath();
      ctx.moveTo(P[i][0], P[i][1]);
      ctx.lineTo(P[j][0], P[j][1]);
      ctx.stroke();
    }
    nodes.forEach((n, i) => {
      if (n.ring !== 2) return;
      ctx.strokeStyle = rgba(mix(c.a, c.b, 0.5), 0.18);
      ctx.beginPath();
      ctx.moveTo(P[i][0], P[i][1]);
      ctx.lineTo(core[0], core[1]);
      ctx.stroke();
    });
    // Signals: a document travels through an embedding and an agent into the core.
    if (t - lastSpawn > 0.16) {
      lastSpawn = t;
      const d = Math.floor(r() * 40);
      const e = edges.filter(([i]) => i === d).map(([, j]) => j);
      const em = e[Math.floor(r() * e.length)];
      const ag = edges.find(([i]) => i === em)?.[1];
      if (em !== undefined && ag !== undefined) sigs.push({ path: [d, em, ag, CORE], t: 0, speed: 0.55 + r() * 0.4 });
    }
    for (let k = sigs.length - 1; k >= 0; k--) {
      const s = sigs[k];
      s.t += 0.016 * s.speed;
      const seg = Math.floor(s.t);
      if (seg >= s.path.length - 1) {
        coreHit = 1;
        sigs.splice(k, 1);
        continue;
      }
      const A = s.path[seg] === CORE ? core : P[s.path[seg]];
      const B = s.path[seg + 1] === CORE ? core : P[s.path[seg + 1]];
      const f = s.t - seg;
      const x = A[0] + (B[0] - A[0]) * f;
      const y = A[1] + (B[1] - A[1]) * f;
      glow(ctx, x, y, 7, seg === 0 ? c.a : c.b, 0.9);
    }
    nodes.forEach((n, i) => {
      const [x, y, z, s] = P[i];
      const depth = (z + 1) / 2;
      if (n.ring === 0) {
        // documents: small page glyphs
        ctx.fillStyle = rgba(c.a, 0.35 + 0.5 * depth);
        ctx.fillRect(x - 3 * s, y - 4 * s, 6 * s, 8 * s);
      } else if (n.ring === 1) {
        ctx.fillStyle = rgba(c.b, 0.4 + 0.5 * depth);
        ctx.beginPath();
        ctx.arc(x, y, 2.2 * s, 0, TAU);
        ctx.fill();
      } else {
        ctx.strokeStyle = rgba(mix(c.a, c.b, 0.5), 0.7);
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(x, y, 5 * s, 0, TAU);
        ctx.stroke();
      }
    });
    coreHit *= 0.94;
    const pulse = 0.5 + 0.5 * Math.sin(t * 2);
    glow(ctx, core[0], core[1], Math.min(w, h) * (0.14 + 0.03 * pulse + 0.04 * coreHit), mix(c.a, c.b, 0.5), c.light ? 0.35 : 0.55);
    glow(ctx, core[0], core[1], 12 + 6 * coreHit, c.paper, c.light ? 0.5 : 0.9);
    ctx.globalCompositeOperation = "source-over";
  };
}

/* ---------- Fiserv: transaction risk network ---------- */
function risk(): Scene {
  const r = rng(23);
  const nodes = Array.from({ length: 64 }, () => ({ x: (r() - 0.5) * 2.4, y: r() * 0.12, z: (r() - 0.5) * 1.6, m: r() < 0.22 }));
  const edges: [number, number][] = [];
  nodes.forEach((n, i) => {
    nodes
      .map((o, j) => ({ j, d: j === i ? Infinity : (o.x - n.x) ** 2 + (o.z - n.z) ** 2 }))
      .sort((p, q) => p.d - q.d)
      .slice(0, 2)
      .forEach(({ j }) => edges.push([i, j]));
  });
  type Tx = { e: number; t: number; dir: number; score: number };
  const txs: Tx[] = [];
  const flags: { n: number; t0: number; score: number }[] = [];
  let last = 0;
  return (ctx, w, h, t, px, py, c) => {
    const cam = camera(w * 0.5, h * 0.62, Math.min(w * 0.42, h * 0.7), -0.35 + Math.sin(t * 0.08) * 0.25 + px * 0.2, 0.55 + py * 0.08, 5);
    ctx.globalCompositeOperation = c.light ? "source-over" : "lighter";
    // perspective floor
    ctx.lineWidth = 1;
    for (let k = -6; k <= 6; k++) {
      const a = cam(k * 0.22, -0.02, -1);
      const b = cam(k * 0.22, -0.02, 1);
      ctx.strokeStyle = rgba(c.b, 0.07);
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
      ctx.stroke();
      const d = cam(-1.4, -0.02, k * 0.17);
      const e = cam(1.4, -0.02, k * 0.17);
      ctx.beginPath();
      ctx.moveTo(d[0], d[1]);
      ctx.lineTo(e[0], e[1]);
      ctx.stroke();
    }
    const P = nodes.map((n) => cam(n.x, n.y, n.z));
    for (const [i, j] of edges) {
      ctx.strokeStyle = rgba(c.b, 0.16);
      ctx.beginPath();
      ctx.moveTo(P[i][0], P[i][1]);
      ctx.lineTo(P[j][0], P[j][1]);
      ctx.stroke();
    }
    if (t - last > 0.07) {
      last = t;
      const x = r();
      txs.push({ e: Math.floor(r() * edges.length), t: 0, dir: r() < 0.5 ? 1 : -1, score: x > 0.93 ? 0.86 + r() * 0.13 : r() * 0.6 });
    }
    for (let k = txs.length - 1; k >= 0; k--) {
      const tx = txs[k];
      tx.t += 0.022;
      const [i, j] = tx.dir > 0 ? edges[tx.e] : [edges[tx.e][1], edges[tx.e][0]];
      if (tx.t >= 1) {
        if (tx.score > 0.85) flags.push({ n: j, t0: t, score: tx.score });
        txs.splice(k, 1);
        continue;
      }
      const x = P[i][0] + (P[j][0] - P[i][0]) * tx.t;
      const y = P[i][1] + (P[j][1] - P[i][1]) * tx.t;
      const hot = tx.score > 0.85;
      glow(ctx, x, y, hot ? 8 : 5, hot ? c.a : c.b, hot ? 0.95 : 0.7);
    }
    nodes.forEach((n, i) => {
      const [x, y, , s] = P[i];
      ctx.fillStyle = rgba(n.m ? mix(c.b, c.paper, 0.5) : c.b, 0.75);
      if (n.m) ctx.fillRect(x - 3.2 * s, y - 3.2 * s, 6.4 * s, 6.4 * s);
      else {
        ctx.beginPath();
        ctx.arc(x, y, 2.2 * s, 0, TAU);
        ctx.fill();
      }
    });
    ctx.globalCompositeOperation = "source-over";
    ctx.font = `${Math.max(10, Math.min(w, h) * 0.022)}px ui-monospace, monospace`;
    for (let k = flags.length - 1; k >= 0; k--) {
      const f = flags[k];
      const age = t - f.t0;
      if (age > 2.2) {
        flags.splice(k, 1);
        continue;
      }
      const [x, y] = P[f.n];
      const a = 1 - age / 2.2;
      ctx.strokeStyle = rgba(c.a, a);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x, y, 6 + ease(age / 1.2) * 26, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = rgba(c.a, a);
      ctx.fillText(`risk ${f.score.toFixed(2)}`, x + 10, y - 12 - age * 14);
    }
  };
}

/* ---------- LA County: isometric cloud infrastructure ---------- */
function cloud(): Scene {
  const r = rng(31);
  const tiers = [4, 2, 3, 1, 2, 3]; // sources, ingestion, processing, quality gate, storage, APIs
  const heights = [0.5, 0.8, 1.2, 0.6, 1.5, 0.9];
  const blocks: { tier: number; gx: number; gy: number; h: number; flash: number }[] = [];
  tiers.forEach((n, k) => {
    for (let i = 0; i < n; i++) blocks.push({ tier: k, gx: k * 1.9, gy: (i - (n - 1) / 2) * 1.5, h: heights[k] * (0.8 + r() * 0.4), flash: 0 });
  });
  const inTier = (k: number) => blocks.filter((b) => b.tier === k);
  type Pk = { from: (typeof blocks)[number]; to: (typeof blocks)[number]; t: number; bad: boolean; tier: number };
  const pks: Pk[] = [];
  let last = 0;
  return (ctx, w, h, t, px, py, c) => {
    const S = Math.min(w / 15, h / 9);
    const ox = w * 0.64 - 4.8 * S * 0.87 + px * 10;
    const oy = h * 0.55 + py * 8;
    const iso = (x: number, y: number, z: number): [number, number] => [ox + (x - y) * S * 0.87, oy + (x + y) * S * 0.5 - z * S];
    ctx.globalCompositeOperation = "source-over";
    // ground lanes between tiers
    for (let k = 0; k < tiers.length - 1; k++) {
      for (const a of inTier(k))
        for (const b of inTier(k + 1)) {
          const p = iso(a.gx + 0.5, a.gy + 0.5, 0);
          const q = iso(b.gx + 0.5, b.gy + 0.5, 0);
          ctx.strokeStyle = rgba(c.b, 0.13);
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(p[0], p[1]);
          ctx.lineTo(q[0], q[1]);
          ctx.stroke();
        }
    }
    if (t - last > 0.11) {
      last = t;
      const from = inTier(0)[Math.floor(r() * 4)];
      const to = inTier(1)[Math.floor(r() * 2)];
      pks.push({ from, to, t: 0, bad: r() < 0.08, tier: 0 });
    }
    // blocks back to front
    const order = [...blocks].sort((p, q) => p.gx + p.gy - (q.gx + q.gy));
    for (const b of order) {
      const lift = Math.sin(t * 1.2 + b.gx + b.gy) * 0.05;
      const z0 = lift;
      const z1 = b.h + lift;
      const [x0, y0] = iso(b.gx, b.gy, z1);
      const [x1, y1] = iso(b.gx + 1, b.gy, z1);
      const [x2, y2] = iso(b.gx + 1, b.gy + 1, z1);
      const [x3, y3] = iso(b.gx, b.gy + 1, z1);
      const [x1b, y1b] = iso(b.gx + 1, b.gy, z0);
      const [x2b, y2b] = iso(b.gx + 1, b.gy + 1, z0);
      const [x3b, y3b] = iso(b.gx, b.gy + 1, z0);
      const base = b.tier === 3 ? c.b : c.a;
      b.flash *= 0.92;
      ctx.fillStyle = rgba(base, (c.light ? 0.16 : 0.1) + 0.05);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.lineTo(x2b, y2b);
      ctx.lineTo(x1b, y1b);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = rgba(base, (c.light ? 0.22 : 0.14) + 0.05);
      ctx.beginPath();
      ctx.moveTo(x2, y2);
      ctx.lineTo(x3, y3);
      ctx.lineTo(x3b, y3b);
      ctx.lineTo(x2b, y2b);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = rgba(mix(base, c.paper, 0.3 + 0.5 * b.flash), (c.light ? 0.35 : 0.22) + 0.5 * b.flash);
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.lineTo(x3, y3);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = rgba(base, 0.6);
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    // packets travel tier to tier; bad records stop at the quality gate
    ctx.globalCompositeOperation = c.light ? "source-over" : "lighter";
    for (let k = pks.length - 1; k >= 0; k--) {
      const p = pks[k];
      p.t += 0.03;
      if (p.t >= 1) {
        p.to.flash = 1;
        if (p.tier === 2 && p.bad) {
          pks.splice(k, 1); // quarantined at the gate
          continue;
        }
        const next = inTier(p.tier + 2);
        if (!next.length) {
          pks.splice(k, 1);
          continue;
        }
        p.from = p.to;
        p.to = next[Math.floor(r() * next.length)];
        p.tier += 1;
        p.t = 0;
      }
      const a = iso(p.from.gx + 0.5, p.from.gy + 0.5, 0.05);
      const b = iso(p.to.gx + 0.5, p.to.gy + 0.5, 0.05);
      const x = a[0] + (b[0] - a[0]) * p.t;
      const y = a[1] + (b[1] - a[1]) * p.t;
      glow(ctx, x, y, 6, p.bad && p.tier >= 2 ? c.paper : c.b, p.bad && p.tier >= 2 ? 0.5 : 0.9);
    }
    ctx.globalCompositeOperation = "source-over";
  };
}

/* ---------- UPS: logistics network and forecast ---------- */
function logistics(): Scene {
  const r = rng(47);
  const hubs = Array.from({ length: 13 }, (_, i) => ({ x: (i / 12 - 0.5) * 2.2 + (r() - 0.5) * 0.2, z: (r() - 0.5) * 1.1, size: 0.6 + r() * 0.8 }));
  const arcs: [number, number][] = [];
  hubs.forEach((_, i) => {
    if (i > 0) arcs.push([i - 1, i]);
    if (i > 1 && r() < 0.55) arcs.push([Math.floor(r() * i), i]);
  });
  const series = Array.from({ length: 64 }, (_, i) => 0.55 + 0.18 * Math.sin((i / 52) * TAU - 1.2) + (i % 52 > 45 ? 0.22 * Math.sin(((i % 52) - 45) / 7 * Math.PI) : 0) + (r() - 0.5) * 0.05 + i * 0.002);
  const pk: { a: number; t: number; speed: number }[] = [];
  let last = 0;
  const flash = new Float32Array(hubs.length);
  return (ctx, w, h, t, px, py, c) => {
    const cam = camera(w * 0.5, h * 0.3, Math.min(w * 0.4, h * 0.5), Math.sin(t * 0.07) * 0.2 + px * 0.15, 0.6 + py * 0.06, 5);
    ctx.globalCompositeOperation = c.light ? "source-over" : "lighter";
    const P = hubs.map((hb) => cam(hb.x, 0, hb.z));
    const arcPt = (i: number, j: number, f: number) => {
      const A = hubs[i];
      const B = hubs[j];
      const lift = 0.35 + Math.hypot(A.x - B.x, A.z - B.z) * 0.25;
      return cam(A.x + (B.x - A.x) * f, Math.sin(f * Math.PI) * lift, A.z + (B.z - A.z) * f);
    };
    ctx.lineWidth = 1;
    for (const [i, j] of arcs) {
      ctx.strokeStyle = rgba(c.a, 0.18);
      ctx.beginPath();
      for (let s = 0; s <= 24; s++) {
        const [x, y] = arcPt(i, j, s / 24);
        if (s === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    if (t - last > 0.14) {
      last = t;
      pk.push({ a: Math.floor(r() * arcs.length), t: 0, speed: 0.6 + r() * 0.6 });
    }
    for (let k = pk.length - 1; k >= 0; k--) {
      const p = pk[k];
      p.t += 0.012 * p.speed;
      const [i, j] = arcs[p.a];
      if (p.t >= 1) {
        flash[j] = 1;
        pk.splice(k, 1);
        continue;
      }
      for (let tr = 0; tr < 6; tr++) {
        const f = Math.max(0, p.t - tr * 0.02);
        const [x, y] = arcPt(i, j, f);
        ctx.fillStyle = rgba(c.a, 0.8 * (1 - tr / 6));
        ctx.beginPath();
        ctx.arc(x, y, 2.6 - tr * 0.3, 0, TAU);
        ctx.fill();
      }
    }
    hubs.forEach((hb, i) => {
      const [x, y, , s] = P[i];
      flash[i] *= 0.93;
      glow(ctx, x, y, (10 + 14 * flash[i]) * s * hb.size, c.a, 0.35 + 0.5 * flash[i]);
      ctx.fillStyle = rgba(c.b, 0.9);
      ctx.beginPath();
      ctx.arc(x, y, 2.4 * s, 0, TAU);
      ctx.fill();
    });
    ctx.globalCompositeOperation = "source-over";
    // forecast band: history solid, forecast dashed with an interval, drawn progressively
    const x0 = w * 0.6; // right of the lead text column
    const x1 = w * 0.97;
    const yb = h * 0.76;
    const hh = h * 0.16;
    const hist = 52;
    const reveal = ease(((t * 0.18) % 1.4) / 1.0);
    const n = Math.max(2, Math.floor(series.length * reveal));
    const X = (i: number) => x0 + (i / (series.length - 1)) * (x1 - x0);
    const Y = (v: number) => yb - v * hh;
    ctx.strokeStyle = rgba(c.a, 0.12);
    ctx.beginPath();
    ctx.moveTo(x0, yb);
    ctx.lineTo(x1, yb);
    ctx.stroke();
    if (n > hist) {
      ctx.fillStyle = rgba(c.a, 0.12);
      ctx.beginPath();
      for (let i = hist; i < n; i++) ctx.lineTo(X(i), Y(series[i] + 0.04 + (i - hist) * 0.006));
      for (let i = n - 1; i >= hist; i--) ctx.lineTo(X(i), Y(series[i] - 0.04 - (i - hist) * 0.006));
      ctx.closePath();
      ctx.fill();
    }
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = rgba(c.a, 0.85);
    ctx.beginPath();
    for (let i = 0; i < Math.min(n, hist + 1); i++) {
      if (i === 0) ctx.moveTo(X(i), Y(series[i]));
      else ctx.lineTo(X(i), Y(series[i]));
    }
    ctx.stroke();
    if (n > hist) {
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      for (let i = hist; i < n; i++) {
        if (i === hist) ctx.moveTo(X(i), Y(series[i]));
        else ctx.lineTo(X(i), Y(series[i]));
      }
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = rgba(c.paper, 0.25);
      ctx.beginPath();
      ctx.moveTo(X(hist), yb + 4);
      ctx.lineTo(X(hist), yb - hh * 1.05);
      ctx.stroke();
    }
  };
}

/* ---------- Apollo: floating analytics panels ---------- */
function analytics(): Scene {
  const r = rng(59);
  const particles = Array.from({ length: 90 }, () => ({ s: r(), p: r(), target: Math.floor(r() * 3) }));
  return (ctx, w, h, t, px, py, c) => {
    const S = Math.min(w, h);
    const panels = [
      { x: w * 0.22, y: h * 0.2, w: S * 0.46, h: S * 0.3 },
      { x: w * 0.56, y: h * 0.1, w: S * 0.38, h: S * 0.25 },
      { x: w * 0.6, y: h * 0.5, w: S * 0.33, h: S * 0.28 },
    ];
    const shift = (k: number): [number, number] => [px * (6 + k * 6), py * (4 + k * 4) + Math.sin(t * 0.8 + k) * 4];
    ctx.globalCompositeOperation = "source-over";
    // particles flowing from the lower left into the panels
    for (const p of particles) {
      const f = (p.p + t * (0.08 + p.s * 0.08)) % 1;
      const P = panels[p.target];
      const [sx, sy] = shift(p.target);
      const x0 = w * 0.02;
      const y0 = h * 0.95;
      const x1 = P.x + sx + P.w * 0.5;
      const y1 = P.y + sy + P.h * 0.5;
      const cx = (x0 + x1) / 2 - h * 0.1;
      const cy = (y0 + y1) / 2 + h * 0.15;
      const x = (1 - f) * (1 - f) * x0 + 2 * (1 - f) * f * cx + f * f * x1;
      const y = (1 - f) * (1 - f) * y0 + 2 * (1 - f) * f * cy + f * f * y1;
      ctx.fillStyle = rgba(p.s > 0.5 ? c.a : c.b, 0.5 * Math.sin(f * Math.PI));
      ctx.beginPath();
      ctx.arc(x, y, 1.6, 0, TAU);
      ctx.fill();
    }
    panels.forEach((P, k) => {
      const [sx, sy] = shift(k);
      const x = P.x + sx;
      const y = P.y + sy;
      ctx.fillStyle = rgba(c.a, c.light ? 0.08 : 0.05);
      ctx.strokeStyle = rgba(c.a, 0.45);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(x, y, P.w, P.h, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = rgba(c.paper, 0.35);
      ctx.fillRect(x + 14, y + 14, P.w * 0.3, 3);
      const ix = x + 14;
      const iy = y + 28;
      const iw = P.w - 28;
      const ih = P.h - 42;
      if (k === 0) {
        // bars by department
        const n = 9;
        for (let i = 0; i < n; i++) {
          const v = 0.35 + 0.5 * (0.5 + 0.5 * Math.sin(t * 0.9 + i * 0.8)) * (0.6 + 0.4 * Math.sin(i * 1.7));
          const bw = (iw / n) * 0.62;
          const bx = ix + (i * iw) / n;
          ctx.fillStyle = rgba(i === 4 ? c.b : c.a, 0.75);
          ctx.beginPath();
          ctx.roundRect(bx, iy + ih * (1 - v), bw, ih * v, [3, 3, 0, 0]);
          ctx.fill();
        }
      } else if (k === 1) {
        // trend line with a moving cursor
        ctx.strokeStyle = rgba(c.b, 0.9);
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        const N = 40;
        let cur: [number, number] = [ix, iy];
        for (let i = 0; i <= N; i++) {
          const v = 0.5 + 0.25 * Math.sin(i * 0.35 + t * 0.6) + 0.12 * Math.sin(i * 1.1);
          const xx = ix + (i / N) * iw;
          const yy = iy + ih * (1 - v);
          if (i === 0) ctx.moveTo(xx, yy);
          else ctx.lineTo(xx, yy);
          if (i === Math.floor(((t * 4) % N))) cur = [xx, yy];
        }
        ctx.stroke();
        glow(ctx, cur[0], cur[1], 9, c.b, 0.9);
      } else {
        // occupancy ring
        const v = 0.72 + 0.12 * Math.sin(t * 0.5);
        const cx = x + P.w / 2;
        const cy = y + P.h / 2 + 6;
        const R = Math.min(iw, ih) * 0.42;
        ctx.lineWidth = 7;
        ctx.strokeStyle = rgba(c.a, 0.15);
        ctx.beginPath();
        ctx.arc(cx, cy, R, 0, TAU);
        ctx.stroke();
        ctx.strokeStyle = rgba(c.a, 0.9);
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(cx, cy, R, -Math.PI / 2, -Math.PI / 2 + TAU * v);
        ctx.stroke();
        ctx.lineCap = "butt";
        ctx.fillStyle = rgba(c.paper, 0.85);
        ctx.font = `600 ${Math.round(R * 0.5)}px ui-sans-serif, system-ui`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(`${Math.round(v * 100)}%`, cx, cy);
        ctx.textAlign = "start";
        ctx.textBaseline = "alphabetic";
      }
    });
  };
}

export const SCENES: Record<SceneId, () => Scene> = { neural, risk, cloud, logistics, analytics };
