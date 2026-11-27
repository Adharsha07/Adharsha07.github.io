import { buildSphere } from "@/lib/sphere";

/**
 * Static SVG of the network sphere: shown before WebGL loads, and always on phones, under reduced motion,
 * with data saver or without WebGL. Front and back hemispheres are separate paths so depth reads without
 * per-element opacity (four DOM nodes in total).
 */
export default function SphereFallback() {
  const { nodes, edges } = buildSphere({ count: 300, neighbours: 3 });
  // Fixed view: tilt the sphere a little so the poles don't face the viewer.
  const tilt = 0.35;
  const yaw = 0.6;
  const P = (n: { x: number; y: number; z: number }) => {
    const x1 = n.x * Math.cos(yaw) + n.z * Math.sin(yaw);
    const z1 = -n.x * Math.sin(yaw) + n.z * Math.cos(yaw);
    const y2 = n.y * Math.cos(tilt) - z1 * Math.sin(tilt);
    const z2 = n.y * Math.sin(tilt) + z1 * Math.cos(tilt);
    return { x: 50 + x1 * 46, y: 50 - y2 * 46, z: z2 };
  };
  const pts = nodes.map(P);
  const f = (v: number) => v.toFixed(1);
  let front = "";
  let back = "";
  for (const [a, b] of edges) {
    const A = pts[a];
    const B = pts[b];
    const seg = `M${f(A.x)} ${f(A.y)}L${f(B.x)} ${f(B.y)}`;
    if (A.z + B.z > 0) front += seg;
    else back += seg;
  }
  const dot = (p: { x: number; y: number }, r: number) => `M${f(p.x - r)} ${f(p.y)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
  let dotsFront = "";
  let dotsBack = "";
  pts.forEach((p) => {
    if (p.z > 0) dotsFront += dot(p, 0.55);
    else dotsBack += dot(p, 0.4);
  });
  return (
    <div className="sphere-fallback" aria-hidden="true">
      <div className="sphere-halo" />
      <svg viewBox="0 0 100 100" focusable="false">
        <path d={back} stroke="var(--signal)" strokeWidth="0.08" opacity="0.14" fill="none" />
        <path d={dotsBack} fill="var(--signal)" opacity="0.25" />
        <path d={front} stroke="var(--signal)" strokeWidth="0.12" opacity="0.42" fill="none" />
        <path d={dotsFront} fill="var(--paper)" opacity="0.85" />
      </svg>
    </div>
  );
}
