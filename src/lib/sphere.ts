/**
 * Deterministic network-sphere geometry shared by the WebGL scene and the static SVG fallback.
 * Points are spread evenly with a Fibonacci spiral (no clumping at the poles); each point links to its
 * nearest neighbours, which gives the triangulated "network globe" look without a mesh.
 */

export type SphereNode = { x: number; y: number; z: number; tint: number; scatter: [number, number, number] };
export type Sphere = { nodes: SphereNode[]; edges: [number, number][] };

/** Small deterministic PRNG (Park–Miller), so every render of a form is identical. */
export function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function buildSphere({ count = 520, neighbours = 3, radius = 1, seed = 7 } = {}): Sphere {
  const rand = rng(seed);
  const golden = Math.PI * (3 - Math.sqrt(5));
  const nodes: SphereNode[] = [];
  for (let i = 0; i < count; i++) {
    const y = 1 - (i / (count - 1)) * 2;
    const r = Math.sqrt(1 - y * y);
    const theta = golden * i;
    // A little jitter so the network reads as organic, not as a lathe.
    const j = 1 + (rand() - 0.5) * 0.04;
    const x = Math.cos(theta) * r * j * radius;
    const z = Math.sin(theta) * r * j * radius;
    // Scattered start position for the intro: the cloud drifts in from the left and condenses.
    const s = 2.2 + rand() * 3.5;
    const scatter: [number, number, number] = [
      x * s - (2 + rand() * 6) * radius,
      y * radius * s * 0.8 + (rand() - 0.5) * radius,
      z * s + (rand() - 0.5) * 2 * radius,
    ];
    // ~12% of nodes carry the violet secondary accent.
    nodes.push({ x, y: y * radius * j, z, tint: rand() < 0.12 ? 1 : 0, scatter });
  }
  const seen = new Set<string>();
  const edges: [number, number][] = [];
  for (let a = 0; a < count; a++) {
    const A = nodes[a];
    const near: { b: number; d: number }[] = [];
    for (let b = 0; b < count; b++) {
      if (a === b) continue;
      const B = nodes[b];
      const d = (A.x - B.x) ** 2 + (A.y - B.y) ** 2 + (A.z - B.z) ** 2;
      near.push({ b, d });
    }
    near.sort((p, q) => p.d - q.d || p.b - q.b);
    for (let k = 0; k < neighbours; k++) {
      const b = near[k].b;
      const key = a < b ? `${a}-${b}` : `${b}-${a}`;
      if (!seen.has(key)) {
        seen.add(key);
        edges.push([a, b]);
      }
    }
  }
  return { nodes, edges };
}
