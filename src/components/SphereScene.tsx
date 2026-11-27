"use client";
/* eslint-disable react-hooks/immutability, react-hooks/purity, react-hooks/refs -- The React Compiler rules cannot
   tell that useFrame callbacks run once per animation frame, not during render. Three.js buffers, uniforms and the
   group transform are mutated there on purpose (the standard R3F pattern, no re-renders); Math.random and
   performance.now drive the animation; material refs are only read inside useFrame. */

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { buildSphere } from "@/lib/sphere";

type Shared = {
  progress: number; // 0..5 through the page's layers
  pointer: { x: number; y: number; active: boolean };
  scrollImpulse: number;
  colors: { signal: THREE.Color; violet: THREE.Color; paper: THREE.Color };
  light: boolean;
};

const R = 2.35;
const MAX_PULSES = 160;

const nodeVert = /* glsl */ `
  attribute vec3 aStart;
  attribute float aAct;
  attribute float aTint;
  uniform float uIntro;
  uniform float uPR;
  uniform float uSize;
  varying float vAct;
  varying float vTint;
  varying float vFace;
  void main() {
    vec3 p = mix(aStart, position, uIntro);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vec3 n = normalize(mat3(modelViewMatrix) * position);
    vFace = clamp(n.z * 0.5 + 0.5, 0.0, 1.0);
    vAct = aAct;
    vTint = aTint;
    gl_Position = projectionMatrix * mv;
    gl_PointSize = (uSize * (0.5 + 0.7 * vFace) + aAct * 5.0) * uPR * (9.0 / -mv.z);
  }`;
const nodeFrag = /* glsl */ `
  uniform vec3 uSignal;
  uniform vec3 uViolet;
  uniform vec3 uPaper;
  uniform float uAlpha;
  varying float vAct;
  varying float vTint;
  varying float vFace;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float disc = smoothstep(0.5, 0.08, d);
    vec3 c = mix(uSignal, uViolet, vTint);
    c = mix(c, uPaper, 0.3 * vFace + 0.6 * vAct);
    float a = disc * min(1.0, (0.12 + 0.88 * vFace) * uAlpha + vAct);
    gl_FragColor = vec4(c, a);
  }`;
const edgeVert = /* glsl */ `
  attribute vec3 aStart;
  attribute float aHot;
  uniform float uIntro;
  varying float vHot;
  varying float vFace;
  void main() {
    vec3 p = mix(aStart, position, uIntro);
    vec3 n = normalize(mat3(modelViewMatrix) * position);
    vFace = clamp(n.z * 0.5 + 0.5, 0.0, 1.0);
    vHot = aHot;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }`;
const edgeFrag = /* glsl */ `
  uniform vec3 uSignal;
  uniform vec3 uPaper;
  uniform float uEdge;
  varying float vHot;
  varying float vFace;
  void main() {
    vec3 c = mix(uSignal, uPaper, vHot * 0.6);
    float a = (0.025 + 0.26 * vFace * vFace) * uEdge + vHot * 0.85;
    gl_FragColor = vec4(c, a);
  }`;
const haloVert = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const haloFrag = /* glsl */ `
  uniform vec3 uSignal;
  uniform float uIntro;
  uniform float uStrength;
  varying vec2 vUv;
  void main() {
    float d = length(vUv - 0.5);
    // Plane is 3.2R wide, so the sphere's silhouette sits at d = 0.3125.
    float inner = smoothstep(0.32, 0.0, d) * 0.10;
    float rim = exp(-pow((d - 0.305) / 0.022, 2.0)) * 0.22;
    float outer = smoothstep(0.5, 0.29, d) * smoothstep(0.26, 0.31, d) * 0.16;
    gl_FragColor = vec4(uSignal, (inner + rim + outer) * uIntro * uStrength);
  }`;
const pulseVert = /* glsl */ `
  attribute float aLife;
  uniform float uPR;
  varying float vLife;
  void main() {
    vLife = aLife;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = 9.0 * uPR * (9.0 / -mv.z) * step(0.001, aLife);
  }`;
const pulseFrag = /* glsl */ `
  uniform vec3 uSignal;
  uniform vec3 uPaper;
  varying float vLife;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float core = smoothstep(0.18, 0.0, d);
    float glow = smoothstep(0.5, 0.0, d) * 0.55;
    gl_FragColor = vec4(mix(uSignal, uPaper, core), (core + glow) * vLife);
  }`;

function useSphereGeometry(count: number, radius: number, seed: number) {
  return useMemo(() => {
    const s = buildSphere({ count, radius, seed });
    const n = s.nodes.length;
    const pos = new Float32Array(n * 3);
    const start = new Float32Array(n * 3);
    const tint = new Float32Array(n);
    s.nodes.forEach((p, i) => {
      pos.set([p.x, p.y, p.z], i * 3);
      start.set(p.scatter, i * 3);
      tint[i] = p.tint;
    });
    return { sphere: s, pos, start, tint };
  }, [count, radius, seed]);
}

function NetworkSphere({ shared }: { shared: React.RefObject<Shared> }) {
  const { camera, size, gl } = useThree();
  const group = useRef<THREE.Group>(null);
  const halo = useRef<THREE.Mesh>(null);
  const [light, setLight] = useState(false);

  const outer = useSphereGeometry(520, R, 7);
  const inner = useSphereGeometry(170, R * 0.58, 19);

  const g = useMemo(() => {
    const n = outer.sphere.nodes.length;
    const act = new Float32Array(n);
    const nodeGeo = new THREE.BufferGeometry();
    nodeGeo.setAttribute("position", new THREE.BufferAttribute(outer.pos, 3));
    nodeGeo.setAttribute("aStart", new THREE.BufferAttribute(outer.start, 3));
    nodeGeo.setAttribute("aTint", new THREE.BufferAttribute(outer.tint, 1));
    nodeGeo.setAttribute("aAct", new THREE.BufferAttribute(act, 1));

    const innerGeo = new THREE.BufferGeometry();
    innerGeo.setAttribute("position", new THREE.BufferAttribute(inner.pos, 3));
    innerGeo.setAttribute("aStart", new THREE.BufferAttribute(inner.start, 3));
    innerGeo.setAttribute("aTint", new THREE.BufferAttribute(inner.tint, 1));
    innerGeo.setAttribute("aAct", new THREE.BufferAttribute(new Float32Array(inner.sphere.nodes.length), 1));

    const edges = outer.sphere.edges;
    const ep = new Float32Array(edges.length * 6);
    const es = new Float32Array(edges.length * 6);
    edges.forEach(([a, b], i) => {
      ep.set([outer.pos[a * 3], outer.pos[a * 3 + 1], outer.pos[a * 3 + 2], outer.pos[b * 3], outer.pos[b * 3 + 1], outer.pos[b * 3 + 2]], i * 6);
      es.set([outer.start[a * 3], outer.start[a * 3 + 1], outer.start[a * 3 + 2], outer.start[b * 3], outer.start[b * 3 + 1], outer.start[b * 3 + 2]], i * 6);
    });
    const hot = new Float32Array(edges.length * 2);
    const edgeGeo = new THREE.BufferGeometry();
    edgeGeo.setAttribute("position", new THREE.BufferAttribute(ep, 3));
    edgeGeo.setAttribute("aStart", new THREE.BufferAttribute(es, 3));
    edgeGeo.setAttribute("aHot", new THREE.BufferAttribute(hot, 1));

    const pulseGeo = new THREE.BufferGeometry();
    pulseGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(MAX_PULSES * 3), 3));
    pulseGeo.setAttribute("aLife", new THREE.BufferAttribute(new Float32Array(MAX_PULSES), 1));

    const out: number[][] = outer.sphere.nodes.map(() => []);
    edges.forEach(([a, b], i) => {
      out[a].push(i);
      out[b].push(i);
    });
    const pulses = Array.from({ length: MAX_PULSES }, () => ({ edge: -1, from: 0, t: 0, speed: 1 }));
    return { nodeGeo, innerGeo, edgeGeo, pulseGeo, act, hot, out, pulses, edges };
  }, [outer, inner]);

  const u = useMemo(() => {
    const pr = { value: Math.min(gl.getPixelRatio(), 1.5) };
    const c = () => ({ value: new THREE.Color() });
    return {
      node: { uIntro: { value: 0 }, uPR: pr, uSize: { value: 3.4 }, uSignal: c(), uViolet: c(), uPaper: c(), uAlpha: { value: 1 } },
      inner: { uIntro: { value: 0 }, uPR: pr, uSize: { value: 2.2 }, uSignal: c(), uViolet: c(), uPaper: c(), uAlpha: { value: 0.35 } },
      edge: { uIntro: { value: 0 }, uSignal: c(), uPaper: c(), uEdge: { value: 0 } },
      halo: { uSignal: c(), uIntro: { value: 0 }, uStrength: { value: 1 } },
      pulse: { uPR: pr, uSignal: c(), uPaper: c() },
    };
  }, [gl]);

  const spawn = (edge: number, from: number, speed = 1) => {
    const slot = g.pulses.find((p) => p.edge < 0);
    if (slot) Object.assign(slot, { edge, from, t: 0, speed });
  };

  // R3F gives each material its own copy of the uniforms object, so per-frame values are written into the
  // live materials (collected by ref), never into the template objects above.
  const mats = useRef<(THREE.ShaderMaterial | null)[]>([]);
  const reg = (i: number) => (m: THREE.ShaderMaterial | null) => {
    mats.current[i] = m;
  };
  const setU = (name: string, val: number | THREE.Color) => {
    for (const m of mats.current) {
      const uni = m?.uniforms[name];
      if (!uni) continue;
      if (val instanceof THREE.Color) (uni.value as THREE.Color).copy(val);
      else uni.value = val;
    }
  };
  const v = useMemo(() => new THREE.Vector3(), []);
  const smooth = useRef({ p: 0, rx: 0, ry: 0, start: 0 });

  useFrame((_, dt) => {
    const s = shared.current;
    const grp = group.current;
    if (!grp) return;
    const d = Math.min(dt, 1 / 30);
    const sm = smooth.current;
    // Wall-clock time (not frame count), so slow or throttled frames still complete the intro on schedule.
    const now = performance.now();
    if (!sm.start) sm.start = now;
    const t = (now - sm.start) / 1000;

    if (s.light !== light) setLight(s.light);
    setU("uSignal", s.colors.signal);
    setU("uViolet", s.colors.violet);
    setU("uPaper", s.colors.paper);
    setU("uStrength", s.light ? 0.6 : 1);

    // Intro: the scattered cloud condenses into the sphere over ~2.8 s (ease-out cubic), then edges fade in.
    const k = Math.min(1, t / 2.8);
    const intro = 1 - Math.pow(1 - k, 3);
    setU("uIntro", intro);
    setU("uEdge", THREE.MathUtils.smoothstep(intro, 0.55, 1));

    // Placement: right side of the hero on wide screens, top-centre on tall ones; drifts and shrinks on scroll.
    sm.p += (s.progress - sm.p) * Math.min(1, d * 3);
    // Same footprint as the SVG fallback (.sphere-fallback in globals.css), so the crossfade never jumps:
    // wide screens: centre 71% / 48%, diameter 0.92 × min(38vw, 66vh); tall tablets: 50% / 30%, min(92vw, 520px).
    const W = size.width;
    const H = size.height;
    const halfH = 9 * Math.tan(THREE.MathUtils.degToRad(17.5));
    const halfW = halfH * (W / H);
    const tall = W <= 1023 && W / H < 1;
    const cx = tall ? 0.5 : 0.71;
    const cy = tall ? 0.3 : 0.48;
    const rPx = 0.46 * (tall ? Math.min(0.92 * W, 520) : Math.min(0.38 * W, 0.66 * H));
    const fit = (rPx * ((2 * halfH) / H)) / R;
    const baseX = (cx - 0.5) * 2 * halfW;
    const baseY = (0.5 - cy) * 2 * halfH;
    const leave = Math.min(1, sm.p);
    grp.position.set(baseX + leave * (tall ? 0 : 0.6), baseY - leave * 0.3, -leave * 1.2);
    grp.scale.setScalar(fit * (1 - leave * 0.1));

    // Rotation: slow drift, scroll turns the globe, the pointer tilts it toward itself.
    const px = s.pointer.active ? s.pointer.x : 0;
    const py = s.pointer.active ? s.pointer.y : 0;
    sm.ry += (px * 0.45 - sm.ry) * Math.min(1, d * 2.5);
    sm.rx += (-py * 0.3 - sm.rx) * Math.min(1, d * 2.5);
    grp.rotation.set(0.32 + sm.rx, t * 0.07 + sm.p * 1.3 + sm.ry, 0.08);
    grp.updateMatrixWorld();
    if (halo.current) {
      halo.current.position.copy(grp.position);
      halo.current.scale.setScalar(grp.scale.x);
      halo.current.quaternion.copy(camera.quaternion);
    }

    // Pointer as a query: nodes near the cursor light up and fire signals along their edges.
    const ready = intro > 0.95;
    const sx0 = ((px + 1) / 2) * size.width;
    const sy0 = ((1 - py) / 2) * size.height;
    const nodes = outer.sphere.nodes;
    for (let i = 0; i < nodes.length; i++) {
      let target = 0;
      if (s.pointer.active && ready) {
        v.set(outer.pos[i * 3], outer.pos[i * 3 + 1], outer.pos[i * 3 + 2]).applyMatrix4(grp.matrixWorld);
        const facing = v.z - grp.position.z > 0;
        v.project(camera);
        const dist = Math.hypot(((v.x + 1) / 2) * size.width - sx0, ((1 - v.y) / 2) * size.height - sy0);
        if (facing && dist < 110) target = 1 - dist / 110;
      }
      if (target > 0.7 && g.act[i] < 0.3) {
        const e = g.out[i];
        if (e.length) spawn(e[(i * 7 + Math.floor(t * 10)) % e.length], i);
      }
      g.act[i] = Math.max(target * 0.9, g.act[i] - d * 0.8);
    }
    // Ambient activity so the network is visibly alive even before any input.
    if (ready && Math.random() < d * 1.6) {
      const i = Math.floor(Math.random() * nodes.length);
      g.act[i] = 0.8;
      const e = g.out[i];
      if (e.length) spawn(e[Math.floor(Math.random() * e.length)], i, 0.8);
    }
    if (ready && s.scrollImpulse > 0.5) {
      for (let c = 0; c < Math.min(5, Math.floor(s.scrollImpulse)); c++) {
        const i = Math.floor(Math.random() * nodes.length);
        g.act[i] = 1;
        const e = g.out[i];
        if (e.length) spawn(e[Math.floor(Math.random() * e.length)], i, 1.2);
      }
    }
    s.scrollImpulse = 0;

    for (let e = 0; e < g.hot.length; e++) g.hot[e] = Math.max(0, g.hot[e] - d * 1.8);
    const pp = g.pulseGeo.attributes.position.array as Float32Array;
    const pl = g.pulseGeo.attributes.aLife.array as Float32Array;
    g.pulses.forEach((p, k2) => {
      if (p.edge < 0) {
        pl[k2] = 0;
        return;
      }
      p.t += d * 1.6 * p.speed;
      const [a, b] = g.edges[p.edge];
      const from = p.from === a ? a : b;
      const to = from === a ? b : a;
      const tt = Math.min(1, p.t);
      for (let c = 0; c < 3; c++) pp[k2 * 3 + c] = outer.pos[from * 3 + c] + (outer.pos[to * 3 + c] - outer.pos[from * 3 + c]) * tt;
      pl[k2] = 1;
      g.hot[p.edge * 2] = Math.max(g.hot[p.edge * 2], 0.9);
      g.hot[p.edge * 2 + 1] = Math.max(g.hot[p.edge * 2 + 1], 0.9);
      if (p.t >= 1) {
        g.act[to] = Math.max(g.act[to], 0.7);
        const came = p.edge;
        p.edge = -1;
        const next = g.out[to].filter((x) => x !== came);
        if (next.length && Math.random() < 0.55) spawn(next[Math.floor(Math.random() * next.length)], to, p.speed);
      }
    });

    g.nodeGeo.attributes.aAct.needsUpdate = true;
    g.edgeGeo.attributes.aHot.needsUpdate = true;
    g.pulseGeo.attributes.position.needsUpdate = true;
    g.pulseGeo.attributes.aLife.needsUpdate = true;
  });

  const blending = light ? THREE.NormalBlending : THREE.AdditiveBlending;
  return (
    <>
      <mesh ref={halo} renderOrder={-1}>
        <planeGeometry args={[R * 3.2, R * 3.2]} />
        <shaderMaterial key={`h${light}`} ref={reg(0)} vertexShader={haloVert} fragmentShader={haloFrag} uniforms={u.halo} transparent depthWrite={false} blending={blending} />
      </mesh>
      <group ref={group}>
        <points geometry={g.innerGeo} frustumCulled={false}>
          <shaderMaterial key={`i${light}`} ref={reg(1)} vertexShader={nodeVert} fragmentShader={nodeFrag} uniforms={u.inner} transparent depthWrite={false} blending={blending} />
        </points>
        <lineSegments geometry={g.edgeGeo} frustumCulled={false}>
          <shaderMaterial key={`e${light}`} ref={reg(2)} vertexShader={edgeVert} fragmentShader={edgeFrag} uniforms={u.edge} transparent depthWrite={false} blending={blending} />
        </lineSegments>
        <points geometry={g.nodeGeo} frustumCulled={false}>
          <shaderMaterial key={`n${light}`} ref={reg(3)} vertexShader={nodeVert} fragmentShader={nodeFrag} uniforms={u.node} transparent depthWrite={false} blending={blending} />
        </points>
        <points geometry={g.pulseGeo} frustumCulled={false}>
          <shaderMaterial key={`p${light}`} ref={reg(4)} vertexShader={pulseVert} fragmentShader={pulseFrag} uniforms={u.pulse} transparent depthWrite={false} blending={blending} />
        </points>
      </group>
    </>
  );
}

function readColors(s: Shared) {
  const cs = getComputedStyle(document.documentElement);
  s.colors.signal.set(cs.getPropertyValue("--signal").trim() || "#46e3ff");
  s.colors.violet.set(cs.getPropertyValue("--signal-2").trim() || "#9d8cff");
  s.colors.paper.set(cs.getPropertyValue("--paper").trim() || "#e6eeff");
  s.light = document.documentElement.dataset.theme === "light";
}

export default function SphereScene({ onReady }: { onReady?: () => void }) {
  const shared = useRef<Shared>({
    progress: 0,
    pointer: { x: 0, y: 0, active: false },
    scrollImpulse: 0,
    colors: { signal: new THREE.Color(), violet: new THREE.Color(), paper: new THREE.Color() },
    light: false,
  });
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const s = shared.current;
    readColors(s);
    const mo = new MutationObserver(() => readColors(s));
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    const onVis = () => setVisible(!document.hidden);
    document.addEventListener("visibilitychange", onVis);

    let lastY = window.scrollY;
    const onScroll = () => {
      const mid = window.scrollY + window.innerHeight * 0.5;
      let prog = 0;
      document.querySelectorAll<HTMLElement>("[data-layer]").forEach((el, i) => {
        if (mid >= el.offsetTop) prog = i + Math.min(1, (mid - el.offsetTop) / (el.offsetHeight || 1)) - 0.5;
      });
      s.progress = Math.max(0, prog);
      s.scrollImpulse += Math.abs(window.scrollY - lastY) / 80;
      lastY = window.scrollY;
    };
    const onMove = (e: PointerEvent) => {
      s.pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      s.pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
      s.pointer.active = e.pointerType === "mouse" || e.pointerType === "pen";
    };
    const onLeave = () => (s.pointer.active = false);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerleave", onLeave);
    return () => {
      mo.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return (
    <Canvas
      dpr={[1, 1.5]}
      camera={{ fov: 35, near: 0.1, far: 100, position: [0, 0, 9] }}
      gl={{ antialias: true, alpha: true, powerPreference: "low-power" }}
      frameloop={visible ? "always" : "never"}
      onCreated={() => onReady?.()}
      aria-hidden
    >
      <NetworkSphere shared={shared} />
    </Canvas>
  );
}
