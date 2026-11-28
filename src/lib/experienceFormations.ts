import type { CaseSlug } from "@/content/caseStudies";
import { randomUnit } from "./burst";
import { buildSphere, rng } from "./sphere";

/**
 * Particle formations for the Experience section (components/experience). One set of particles takes every shape:
 * the neural sphere and one formation per company. Index i is the same particle in every formation, so moving
 * between them is a true per-particle interpolation, not a cross-fade. The first `m` particles are "neurons": they
 * are larger and carry the formation's connections (`edges`, index pairs below m), so connections are precomputed
 * per formation instead of searched every frame.
 *
 * Per particle: position (pos), colour (col), a flow vector (shader streams the particle back and forth along it,
 * which reads as movement along routes, pipes and spokes), an optional orbit (the shader turns the particle around a
 * centre and axis, so context rings actually circle their agent) and a wave weight (shader ripples it vertically).
 * Only dust orbits; neurons stay put so the precomputed connections and pulses always meet them.
 * Shapes fit roughly inside x ±1.3, y ±1, z ±1.
 */

export type FormationId = "sphere" | CaseSlug;
export type Formation = {
  pos: Float32Array;
  col: Float32Array;
  flow: Float32Array;
  /** Per particle: orbit centre xyz and angular speed (rad/s; 0 = no orbit). */
  orbit: Float32Array;
  /** Per particle: orbit axis xyz (unit) and, in w, the wave weight. */
  axis: Float32Array;
  edges: Uint32Array;
  /** Edge indices that pulses prefer (the paths requests or data take), so motion reads as a process. */
  routes: Uint32Array;
  /** Named points of the formation, labelled on screen while a case study is open. */
  anchors: { label: string; p: V }[];
  /** Half-extents for framing: radius around the vertical axis (covers any yaw) and height, robust to outliers. */
  ext: [number, number];
};

export type V = [number, number, number];
const hex = (h: string): V => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
const mixc = (a: V, b: V, k: number): V => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

/** A point on a ring of radius `rad` around `c`, in the plane with normal `nv`, plus the ring's tangent there. */
function ring(c: V, nv: V, rad: number, a: number): { p: V; t: V } {
  const len = Math.hypot(...nv) || 1;
  const n: V = [nv[0] / len, nv[1] / len, nv[2] / len];
  const ref: V = Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const cross = (x: V, y: V): V => [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
  let e1 = cross(n, ref);
  const l1 = Math.hypot(...e1);
  e1 = [e1[0] / l1, e1[1] / l1, e1[2] / l1];
  const e2 = cross(n, e1);
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  return {
    p: [c[0] + (e1[0] * ca + e2[0] * sa) * rad, c[1] + (e1[1] * ca + e2[1] * sa) * rad, c[2] + (e1[2] * ca + e2[2] * sa) * rad],
    t: [-e1[0] * sa + e2[0] * ca, -e1[1] * sa + e2[1] * ca, -e1[2] * sa + e2[2] * ca],
  };
}

class Builder {
  pos: Float32Array;
  col: Float32Array;
  flow: Float32Array;
  orbit: Float32Array;
  axis: Float32Array;
  edges: number[] = [];
  routes: number[] = [];
  anchors: { label: string; p: V }[] = [];
  i = 0;
  constructor(
    public n: number,
    public m: number,
    public r: () => number,
  ) {
    this.pos = new Float32Array(n * 3);
    this.col = new Float32Array(n * 3);
    this.flow = new Float32Array(n * 3);
    this.orbit = new Float32Array(n * 4);
    this.axis = new Float32Array(n * 4);
  }
  get full() {
    return this.i >= this.n;
  }
  add(p: V, c: V, flow: V = [0, 0, 0], wave = 0, orb?: { c: V; axis: V; speed: number }) {
    if (this.i >= this.n) return -1;
    const k = this.i++;
    this.pos.set(p, k * 3);
    this.col.set(c, k * 3);
    this.flow.set(flow, k * 3);
    this.axis[k * 4 + 3] = wave;
    if (orb) {
      const l = Math.hypot(...orb.axis) || 1;
      this.orbit.set([orb.c[0], orb.c[1], orb.c[2], orb.speed], k * 4);
      this.axis.set([orb.axis[0] / l, orb.axis[1] / l, orb.axis[2] / l], k * 4);
    }
    return k;
  }
  /** A connection that pulses prefer. */
  route(a: number, b: number) {
    this.routes.push(this.edges.length / 2);
    this.edges.push(a, b);
  }
  gauss() {
    return Math.sqrt(-2 * Math.log(this.r() + 1e-9)) * Math.cos(2 * Math.PI * this.r());
  }
  /** Connect each index in `ids` to its k nearest others in the same list. */
  knn(ids: number[], k: number) {
    const seen = new Set<string>();
    for (const a of ids) {
      const near = ids
        .filter((b) => b !== a)
        .map((b) => ({ b, d: this.dist2(a, b) }))
        .sort((p, q) => p.d - q.d)
        .slice(0, k);
      for (const { b } of near) {
        const key = a < b ? `${a}-${b}` : `${b}-${a}`;
        if (!seen.has(key)) {
          seen.add(key);
          this.edges.push(a, b);
        }
      }
    }
  }
  dist2(a: number, b: number) {
    const p = this.pos;
    return (p[a * 3] - p[b * 3]) ** 2 + (p[a * 3 + 1] - p[b * 3 + 1]) ** 2 + (p[a * 3 + 2] - p[b * 3 + 2]) ** 2;
  }
  done(): Formation {
    // Any slack (rounding in a builder) becomes faint dust in a shell, so every particle has a place.
    while (!this.full) {
      const u = randomUnit(this.r);
      const rad = 1.1 + this.r() * 0.3;
      this.add([u[0] * rad, u[1] * rad * 0.8, u[2] * rad], [0.12, 0.2, 0.35]);
    }
    const rs: number[] = [];
    const ys: number[] = [];
    for (let k = 0; k < this.n; k++) {
      rs.push(Math.hypot(this.pos[k * 3], this.pos[k * 3 + 2]));
      ys.push(Math.abs(this.pos[k * 3 + 1]));
    }
    const q = (a: number[]) => a.sort((x, y) => x - y)[Math.floor(a.length * 0.995)];
    return {
      pos: this.pos,
      col: this.col,
      flow: this.flow,
      orbit: this.orbit,
      axis: this.axis,
      edges: Uint32Array.from(this.edges),
      routes: Uint32Array.from(this.routes),
      anchors: this.anchors,
      ext: [q(rs), q(ys)],
    };
  }
}

/* The neural sphere, grown from the hero's network sphere (lib/sphere): its connected outer shell of neurons, an
   inner shell wired to it by radial axons, and a luminous core of dust, so it reads as a neural volume, not a globe. */
function sphere(n: number, m: number): Formation {
  const B = new Builder(n, m, rng(7));
  const cyan = hex("#46e3ff");
  const blue = hex("#2f7bff");
  const violet = hex("#9d8cff");
  const gold = hex("#ffc46b");
  const net = buildSphere({ count: Math.round(m * 0.72), neighbours: 3, seed: 7 });
  const outer = net.nodes.map((nd) => {
    const j = 1 + (B.r() - 0.5) * 0.12;
    const c = B.r() < 0.03 ? gold : nd.tint ? violet : mixc(cyan, blue, B.r() * 0.6);
    return B.add([nd.x * j, nd.y * j, nd.z * j], c);
  });
  for (const [a, b] of net.edges) B.edges.push(outer[a], outer[b]);
  const inner: number[] = [];
  while (B.i < m) {
    const u = randomUnit(B.r);
    const rad = 0.48 + B.r() * 0.2;
    inner.push(B.add([u[0] * rad, u[1] * rad, u[2] * rad], mixc(violet, blue, B.r() * 0.5)));
  }
  B.knn(inner, 2);
  // Radial axons: each inner neuron reaches its nearest outer neuron.
  for (const a of inner) {
    let best = outer[0];
    let bd = Infinity;
    for (const b of outer) {
      const d = B.dist2(a, b);
      if (d < bd) {
        bd = d;
        best = b;
      }
    }
    B.edges.push(a, best);
  }
  // Dust: a luminous core that thins toward the shell.
  while (!B.full) {
    const u = randomUnit(B.r);
    const rad = Math.pow(B.r(), 0.75) * 0.92;
    const t = randomUnit(B.r);
    const glow = 1 - rad;
    const c = mixc(mixc(blue, violet, B.r() * 0.5), cyan, glow * 0.5);
    B.add([u[0] * rad, u[1] * rad, u[2] * rad], c.map((x) => x * (0.6 + glow * 0.7)) as V, [t[0] * 0.05, t[1] * 0.05, t[2] * 0.05]);
  }
  return B.done();
}

/* HCA: an orchestration core with four agent clusters around it: retrieval-augmented generation, retrieval, LLM
   reasoning and evaluation. Each agent is a shell of neurons with a bright core and a ring of context that orbits it;
   the core has a slower ring of its own. Requests run as pulses along the spokes between the core and each agent and
   around the ring of agents; documents stream in from the edge of the field to the two retrieval agents. */
function hca(n: number, m: number): Formation {
  const B = new Builder(n, m, rng(11));
  const agents: V[] = [
    [-1.0, 0.36, 0.3], // retrieval-augmented generation
    [0.98, 0.42, -0.28], // retrieval
    [-0.74, -0.48, -0.5], // LLM reasoning
    [0.82, -0.44, 0.48], // evaluation
  ];
  B.anchors = [
    { label: "Orchestration", p: [0, -0.34, 0] },
    { label: "RAG", p: [agents[0][0], agents[0][1] + 0.38, agents[0][2]] },
    { label: "Retrieval", p: [agents[1][0], agents[1][1] + 0.38, agents[1][2]] },
    { label: "LLM reasoning", p: [agents[2][0], agents[2][1] - 0.4, agents[2][2]] },
    { label: "Evaluation", p: [agents[3][0], agents[3][1] - 0.4, agents[3][2]] },
  ];
  const normals: V[] = [
    [0.3, 1, 0.2],
    [-0.4, 1, 0.5],
    [0.6, 0.8, -0.3],
    [-0.2, 1, -0.6],
  ];
  const spin = [0.7, -0.6, 0.55, -0.75];
  const cols: V[] = [hex("#3d7bff"), hex("#46e3ff"), hex("#9d7bff"), hex("#6ea8ff")];
  const core = hex("#c2a4ff");
  const doc = hex("#bfefff");
  const white: V = [1, 1, 1];
  const origin: V = [0, 0, 0];
  const orchN = Math.floor(m * 0.24);
  const agentN = Math.floor((m - orchN) / agents.length);
  const og: number[] = [];
  for (let j = 0; j < orchN; j++) {
    const u = randomUnit(B.r);
    const rad = 0.16 + B.r() * 0.07;
    og.push(B.add([u[0] * rad, u[1] * rad, u[2] * rad], core));
  }
  const groups = agents.map((c, k) => {
    const ids: number[] = [];
    for (let j = 0; j < agentN; j++) {
      const u = randomUnit(B.r);
      const rad = 0.15 + B.r() * 0.05;
      ids.push(B.add([c[0] + u[0] * rad, c[1] + u[1] * rad, c[2] + u[2] * rad], cols[k]));
    }
    return ids;
  });
  while (B.i < m) {
    const u = randomUnit(B.r);
    og.push(B.add([u[0] * 0.2, u[1] * 0.2, u[2] * 0.2], core));
  }
  B.knn(og, 2);
  groups.forEach((g) => B.knn(g, 2));
  // Request paths: the core to each agent (through their facing neurons), and around the ring of agents.
  const link = (A: number[], C: number[], k: number) =>
    A.flatMap((a) => C.map((b) => ({ a, b, d: B.dist2(a, b) })))
      .sort((p, q) => p.d - q.d)
      .slice(0, k)
      .forEach(({ a, b }) => B.route(a, b));
  groups.forEach((g) => link(og, g, 3));
  const order = [0, 1, 3, 2];
  order.forEach((k, j) => link(groups[k], groups[order[(j + 1) % order.length]], 1));

  const D = n - m;
  // Bright cores, turning slowly: each agent's and the orchestrator's.
  for (let j = 0; j < D * 0.14; j++) {
    const k = j % 4;
    const c = agents[k];
    B.add([c[0] + B.gauss() * 0.055, c[1] + B.gauss() * 0.055, c[2] + B.gauss() * 0.055], mixc(cols[k], white, 0.25), [0, 0, 0], 0, { c, axis: normals[k], speed: spin[k] * 0.5 });
  }
  for (let j = 0; j < D * 0.07; j++) B.add([B.gauss() * 0.07, B.gauss() * 0.07, B.gauss() * 0.07], mixc(core, white, 0.3), [0, 0, 0], 0, { c: origin, axis: [0, 1, 0], speed: 0.4 });
  // Context rings orbiting each agent (two radii each), and a wider, slower one around the orchestrator.
  for (let j = 0; j < D * 0.22; j++) {
    const k = j % 5;
    const c: V = k < 4 ? agents[k] : origin;
    const nv: V = k < 4 ? normals[k] : [0.25, 1, 0.15];
    const rad = k < 4 ? (j % 10 < 5 ? 0.29 : 0.36) : 0.46;
    const { p } = ring(c, nv, rad + B.gauss() * 0.01, B.r() * Math.PI * 2);
    const bright = 0.55 + B.r() * 0.35;
    B.add([p[0] + B.gauss() * 0.006, p[1] + B.gauss() * 0.006, p[2] + B.gauss() * 0.006], (k < 4 ? cols[k] : core).map((x) => x * bright) as V, [0, 0, 0], 0, {
      c,
      axis: nv,
      speed: k < 4 ? spin[k] * (rad > 0.3 ? 0.8 : 1.15) : 0.32,
    });
  }
  // Spokes: requests streaming between the orchestrator and each agent along gentle curves.
  const spoke = (c: V, t: number): V => [c[0] * t, c[1] * t + Math.sin(t * Math.PI) * 0.12, c[2] * t];
  for (let j = 0; j < D * 0.2; j++) {
    const k = j % 4;
    const t = 0.12 + B.r() * 0.76;
    const p = spoke(agents[k], t);
    const q = spoke(agents[k], t + 0.02);
    const d: V = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
    const s = ((j % 8 < 4 ? 1 : -1) * 0.09) / (Math.hypot(...d) || 1);
    B.add([p[0] + B.gauss() * 0.014, p[1] + B.gauss() * 0.014, p[2] + B.gauss() * 0.014], mixc(core, cols[k], t).map((x) => x * 0.8) as V, [d[0] * s, d[1] * s, d[2] * s]);
  }
  // Documents streaming in from the edge of the field to the two retrieval agents.
  for (let j = 0; j < D * 0.12; j++) {
    const target = agents[j % 2];
    const u = randomUnit(B.r);
    const from: V = [target[0] + u[0] * 0.6, target[1] + u[1] * 0.45, target[2] + u[2] * 0.6];
    const d: V = [target[0] - from[0], target[1] - from[1], target[2] - from[2]];
    const t = 0.25 + B.r() * 0.5; // the stream's midpoint region; the flow slides each particle along it
    B.add([from[0] + d[0] * t, from[1] + d[1] * t, from[2] + d[2] * t], doc.map((x) => x * (0.35 + B.r() * 0.35)) as V, [d[0] * 0.32, d[1] * 0.32, d[2] * 0.32]);
  }
  // A faint field around the agents, drifting slowly around the whole system.
  while (!B.full) {
    const k = Math.floor(B.r() * 5);
    const c: V = k < 4 ? agents[k] : origin;
    B.add([c[0] + B.gauss() * 0.26, c[1] + B.gauss() * 0.26, c[2] + B.gauss() * 0.26], (k < 4 ? cols[k] : core).map((x) => x * 0.32) as V, [0, 0, 0], 0, { c: origin, axis: [0, 1, 0], speed: 0.06 });
  }
  return B.done();
}

/* Fiserv: a distributed transaction network. Streams run between hubs; four hubs flag anomalies, ringed by risk
   pulses that ripple outward. */
function fiserv(n: number, m: number): Formation {
  const B = new Builder(n, m, rng(23));
  const H = 34;
  const hubs: V[] = Array.from({ length: H }, () => [(B.r() - 0.5) * 2.5, (B.r() - 0.5) * 0.55, (B.r() - 0.5) * 1.7]);
  const anomalies = [3, 11, 19, 27];
  const anomaly = new Set(anomalies);
  const amber = hex("#ffb547");
  const orange = hex("#ff7a2f");
  const blue = hex("#3d8bff");
  const hubPairs: [number, number][] = [];
  const seen = new Set<string>();
  hubs.forEach((h, a) => {
    hubs
      .map((g, b) => ({ b, d: b === a ? Infinity : (g[0] - h[0]) ** 2 + (g[1] - h[1]) ** 2 + (g[2] - h[2]) ** 2 }))
      .sort((p, q) => p.d - q.d)
      .slice(0, 3)
      .forEach(({ b }) => {
        const key = a < b ? `${a}-${b}` : `${b}-${a}`;
        if (!seen.has(key)) {
          seen.add(key);
          hubPairs.push([a, b]);
        }
      });
  });
  const lead: number[] = [];
  const per = Math.floor(m / H);
  hubs.forEach((h, k) => {
    const ids: number[] = [];
    const sd = anomaly.has(k) ? 0.05 : 0.032;
    for (let j = 0; j < per; j++) ids.push(B.add([h[0] + B.gauss() * sd, h[1] + B.gauss() * sd, h[2] + B.gauss() * sd], anomaly.has(k) ? orange : amber));
    lead.push(ids[0]);
    B.knn(ids, 1);
  });
  while (B.i < m) B.add([hubs[0][0] + B.gauss() * 0.03, hubs[0][1], hubs[0][2] + B.gauss() * 0.03], amber);
  for (const [a, b] of hubPairs) B.route(lead[a], lead[b]);
  // Risk pulses: rings around each anomaly, drifting outward.
  const D = n - m;
  for (let j = 0; j < D * 0.14; j++) {
    const h = hubs[anomalies[j % anomalies.length]];
    const a = B.r() * Math.PI * 2;
    const rad = 0.08 + B.r() * 0.12;
    const c = Math.cos(a);
    const s = Math.sin(a);
    B.add([h[0] + c * rad, h[1] + B.gauss() * 0.01, h[2] + s * rad], orange.map((x) => x * (0.45 + B.r() * 0.4)) as V, [c * 0.06, 0, s * 0.06]);
  }
  // Transaction streams along the hub connections.
  while (!B.full) {
    const [a, b] = hubPairs[Math.floor(B.r() * hubPairs.length)];
    const t = B.r();
    const A = hubs[a];
    const C = hubs[b];
    const d: V = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
    const len = Math.hypot(...d) || 1;
    const near = anomaly.has(b) && t > 0.8;
    B.add([A[0] + d[0] * t + B.gauss() * 0.012, A[1] + d[1] * t + B.gauss() * 0.012, A[2] + d[2] * t + B.gauss() * 0.012], near ? orange : (blue.map((x) => x * (0.65 + B.r() * 0.35)) as V), [(d[0] / len) * 0.16, (d[1] / len) * 0.16, (d[2] / len) * 0.16]);
  }
  return B.done();
}

/* LA County: four infrastructure tiers of nodes, pipelines falling between them, links across each tier. */
function laCounty(n: number, m: number): Formation {
  const B = new Builder(n, m, rng(31));
  const tiersY = [0.7, 0.24, -0.22, -0.68];
  const blue = hex("#3a7bff");
  const cyan = hex("#46e3ff");
  const grid = [-0.72, 0, 0.72];
  const nodes: { c: V; tier: number; lead: number }[] = [];
  const perNode = Math.floor(m / (tiersY.length * 9));
  const s = 0.09;
  tiersY.forEach((y, tier) => {
    for (const gx of grid)
      for (const gz of grid) {
        const c: V = [gx * 1.25, y, gz * 0.85];
        const ids: number[] = [];
        for (let j = 0; j < perNode; j++) {
          // points on a small cube's surface
          const f = Math.floor(B.r() * 6);
          const u = (B.r() - 0.5) * 2 * s;
          const v = (B.r() - 0.5) * 2 * s;
          const p: V = f < 2 ? [f ? s : -s, u, v] : f < 4 ? [u, f % 2 ? s : -s, v] : [u, v, f % 2 ? s : -s];
          ids.push(B.add([c[0] + p[0], c[1] + p[1] * 0.6, c[2] + p[2]], tier % 2 ? cyan : blue));
        }
        nodes.push({ c, tier, lead: ids[0] });
      }
  });
  while (B.i < m) B.add([0, 0.7, 0], blue);
  // Links across each tier (grid neighbours) and down through the tiers.
  nodes.forEach((a, i) =>
    nodes.forEach((b, j) => {
      if (j <= i) return;
      const sameTier = a.tier === b.tier && Math.abs(a.c[0] - b.c[0]) + Math.abs(a.c[2] - b.c[2]) < 0.95;
      const below = b.tier === a.tier + 1 && a.c[0] === b.c[0] && a.c[2] === b.c[2];
      if (sameTier || below) B.edges.push(a.lead, b.lead);
    }),
  );
  // Pipelines (data falling tier to tier) and traffic along each tier's links.
  while (!B.full) {
    if (B.r() < 0.6) {
      const a = nodes[Math.floor(B.r() * (nodes.length - 9))];
      const t = B.r();
      const y = a.c[1] - t * 0.46;
      B.add([a.c[0] + B.gauss() * 0.012, y, a.c[2] + B.gauss() * 0.012], cyan.map((x) => x * (0.6 + B.r() * 0.4)) as V, [0, -0.12, 0]);
    } else {
      const tier = Math.floor(B.r() * 4);
      const along = B.r() < 0.5;
      const fixed = grid[Math.floor(B.r() * 3)];
      const t = (B.r() - 0.5) * 1.44;
      const p: V = along ? [t * 1.25, tiersY[tier], fixed * 0.85] : [fixed * 1.25, tiersY[tier], t * 0.85];
      B.add([p[0], p[1] + B.gauss() * 0.01, p[2]], blue.map((x) => x * 0.7) as V, along ? [0.12, 0, 0] : [0, 0, 0.1]);
    }
  }
  return B.done();
}

/* UPS: distribution hubs on a map plane, joined by curved routes that carry shipments, over a rolling demand wave. */
function ups(n: number, m: number): Formation {
  const B = new Builder(n, m, rng(47));
  const gold = hex("#f2c14e");
  const pale = hex("#ffe3a3");
  const amber = hex("#ff9f43");
  const H = 12;
  const hubs: V[] = Array.from({ length: H }, (_, k) => [((k % 4) / 3) * 2.3 - 1.15 + (B.r() - 0.5) * 0.34, 0.06, (Math.floor(k / 4) / 2) * 1.56 - 0.78 + (B.r() - 0.5) * 0.34]);
  const routes: [number, number][] = [];
  const seen = new Set<string>();
  const addRoute = (a: number, b: number) => {
    const key = a < b ? `${a}-${b}` : `${b}-${a}`;
    if (a !== b && !seen.has(key)) {
      seen.add(key);
      routes.push([a, b]);
    }
  };
  hubs.forEach((h, a) =>
    hubs
      .map((g, b) => ({ b, d: b === a ? Infinity : (g[0] - h[0]) ** 2 + (g[2] - h[2]) ** 2 }))
      .sort((p, q) => p.d - q.d)
      .slice(0, 2)
      .forEach(({ b }) => addRoute(a, b)),
  );
  // A few long-haul lanes across the network.
  addRoute(0, 11);
  addRoute(3, 8);
  addRoute(1, 10);
  const arc = (a: number, b: number, t: number): V => {
    const A = hubs[a];
    const C = hubs[b];
    const lift = 0.05 + Math.min(2, Math.hypot(C[0] - A[0], C[2] - A[2])) * 0.24;
    return [A[0] + (C[0] - A[0]) * t, A[1] + Math.sin(t * Math.PI) * lift, A[2] + (C[2] - A[2]) * t];
  };
  // Neurons: hub clumps, then points sampled along each route (consecutive points are connected, so edges trace arcs).
  const hubIds: number[] = [];
  hubs.forEach((h) => {
    for (let j = 0; j < 8; j++) {
      const id = B.add([h[0] + B.gauss() * 0.028, h[1] + B.gauss() * 0.02, h[2] + B.gauss() * 0.028], pale);
      if (j === 0) hubIds.push(id);
    }
  });
  const perRoute = Math.max(4, Math.floor((m - B.i) / routes.length));
  for (const [a, b] of routes) {
    let prev = hubIds[a];
    for (let s = 1; s < perRoute; s++) {
      if (B.i >= m) break;
      const id = B.add(arc(a, b, s / perRoute), gold);
      B.edges.push(prev, id);
      prev = id;
    }
    B.edges.push(prev, hubIds[b]);
  }
  while (B.i < m) B.add(hubs[0], pale);
  // Shipments streaming along the routes.
  const shipN = Math.floor((n - m) * 0.5);
  for (let j = 0; j < shipN; j++) {
    const [a, b] = routes[Math.floor(B.r() * routes.length)];
    const t = B.r();
    const p = arc(a, b, t);
    const q = arc(a, b, Math.min(1, t + 0.02));
    const d: V = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
    const len = Math.hypot(...d) || 1;
    B.add([p[0] + B.gauss() * 0.01, p[1] + B.gauss() * 0.01, p[2] + B.gauss() * 0.01], gold.map((x) => x * (0.65 + B.r() * 0.35)) as V, [(d[0] / len) * 0.1, (d[1] / len) * 0.1, (d[2] / len) * 0.1]);
  }
  // The demand surface under the network: rows of particles that ripple as a rolling wave.
  const rows = 22;
  while (!B.full) {
    const z = -0.92 + (Math.floor(B.r() * rows) / (rows - 1)) * 1.84;
    B.add([(B.r() - 0.5) * 2.7, -0.16 + B.gauss() * 0.006, z + B.gauss() * 0.006], amber.map((x) => x * (0.3 + B.r() * 0.25)) as V, [0.03, 0, 0], 1);
  }
  return B.done();
}

/* Apollo: columns of aggregated data, a bell-curve statistical wave and analytical clusters, teal. */
function apollo(n: number, m: number): Formation {
  const B = new Builder(n, m, rng(59));
  const teal = hex("#2dd4bf");
  const cyan = hex("#67e8f9");
  const light = hex("#8af3e3");
  const bars = 8;
  const heights = [0.42, 0.66, 0.55, 0.86, 0.74, 1.0, 0.8, 0.62];
  const tops: number[] = [];
  // Neurons: analytical clusters and the bar tops (a line chart riding the bars).
  const clusters: V[] = [
    [-0.75, 0.62, -0.55],
    [0.05, 0.8, -0.65],
    [0.82, 0.58, -0.5],
  ];
  const groups: number[][] = clusters.map(() => []);
  const perCluster = Math.floor((m - bars * 4) / clusters.length);
  clusters.forEach((c, k) => {
    for (let j = 0; j < perCluster; j++) groups[k].push(B.add([c[0] + B.gauss() * 0.1, c[1] + B.gauss() * 0.1, c[2] + B.gauss() * 0.1], light));
  });
  groups.forEach((g) => B.knn(g, 2));
  for (let b = 0; b < bars; b++) {
    const x = ((b / (bars - 1)) * 2 - 1) * 1.05;
    const top = -0.7 + heights[b] * 1.1;
    for (let j = 0; j < 4; j++) {
      const id = B.add([x + (j % 2 ? 0.04 : -0.04), top, 0.25 + (j < 2 ? 0.04 : -0.04)], cyan);
      if (j === 0) tops.push(id);
    }
  }
  while (B.i < m) B.add(clusters[0], light);
  for (let b = 1; b < bars; b++) B.edges.push(tops[b - 1], tops[b]);
  // Bars (data stacking upward), then the bell-curve wave.
  const barN = Math.floor((n - m) * 0.5);
  for (let j = 0; j < barN; j++) {
    const b = j % bars;
    const x = ((b / (bars - 1)) * 2 - 1) * 1.05;
    const h = heights[b] * 1.1;
    const y = -0.7 + B.r() * h;
    B.add([x + (B.r() - 0.5) * 0.12, y, 0.25 + (B.r() - 0.5) * 0.12], teal.map((v) => v * (0.6 + 0.4 * ((y + 0.7) / 1.1))) as V, [0, 0.07, 0]);
  }
  while (!B.full) {
    const x = (B.r() - 0.5) * 2.4;
    const z = -0.2 - B.r() * 0.75;
    B.add([x, -0.55 + 0.55 * Math.exp(-(x * x) / 0.3), z], cyan.map((v) => v * 0.55) as V, [0, 0, 0], 0.5);
  }
  return B.done();
}

/** Every formation for `n` particles with `m` neurons. */
export function buildFormations(n: number, m: number): Record<FormationId, Formation> {
  return { sphere: sphere(n, m), hca: hca(n, m), fiserv: fiserv(n, m), "la-county": laCounty(n, m), ups: ups(n, m), apollo: apollo(n, m) };
}

/** Accent each company's card and the sphere's hover tint lean toward (matches the formation's palette). */
export const ACCENT: Record<CaseSlug, string> = {
  hca: "#9d7bff",
  fiserv: "#ffb547",
  "la-county": "#4f8cff",
  ups: "#f2c14e",
  apollo: "#2dd4bf",
};
