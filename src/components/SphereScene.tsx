"use client";
/* eslint-disable react-hooks/immutability, react-hooks/purity -- The React Compiler rules cannot
   tell that useFrame callbacks run once per animation frame, not during render. Three.js buffers, uniforms and the
   group transform are mutated there on purpose (the standard R3F pattern, no re-renders); Math.random and
   performance.now drive the animation; */

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { burstEase, burstFlash, burstVectors, randomUnit } from "@/lib/burst";
import { buildSphere, rng } from "@/lib/sphere";

/**
 * The hero: an abstract neural intelligence core (see docs/DESIGN_SYSTEM.md §18).
 * Four shells of neurons through the volume, joined within each shell and across shells; a few thousand dust
 * particles fill the space; impulses travel the pathways and light the neurons they reach; some pathways form and
 * fade over time. A thin fresnel glass shell with iridescent rim and a pointer-driven specular surrounds it.
 *
 * It responds to the visitor: the pointer tilts it and pulls nearby particles toward itself (gravity), hovering
 * sends activation waves through the volume, dragging the sphere rotates it with inertia. It breathes, and moves
 * between idle, processing (a periodic burst of reasoning) and activated (hover) states. Scrolling parallaxes it and,
 * over the first half-screen, bursts it apart (lib/burst.ts).
 */

type Shared = {
  progress: number; // 0..5 through the page's layers
  pointer: { x: number; y: number; px: number; py: number; active: boolean };
  drag: { active: boolean; lastX: number; lastY: number; vx: number; vy: number; rx: number; ry: number };
  screen: { x: number; y: number; r: number }; // the sphere's on-screen circle (CSS px), for hover and drag
  scrollImpulse: number;
  scroll: number; // scrollY / viewport height
  colors: { signal: THREE.Color; violet: THREE.Color; paper: THREE.Color; blue: THREE.Color; gold: THREE.Color };
  light: boolean;
};

const R = 2.35;
const GOLD = "#ffc46b";
const BLUE = "#2f7bff";

type Quality = { shells: number[]; dust: number; pulses: number; dpr: number };
/** Particle budget from the device: thousands on capable machines, fewer elsewhere. */
function pickQuality(): Quality {
  const cores = navigator.hardwareConcurrency || 4;
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
  if (cores >= 8 && mem >= 8) return { shells: [560, 380, 250, 140], dust: 2600, pulses: 260, dpr: 1.5 };
  if (cores >= 4) return { shells: [460, 300, 190, 110], dust: 1500, pulses: 200, dpr: 1.25 };
  return { shells: [360, 220, 140, 80], dust: 800, pulses: 140, dpr: 1 };
}

const common = /* glsl */ `
  uniform float uIntro;
  uniform float uBurst;
  uniform float uBreath;
  uniform vec3 uAttract;
  uniform float uAttractK;
  uniform float uR2;
  // Condense from the scattered cloud, breathe, burst outward on scroll, and lean toward the pointer (gravity).
  vec3 place(vec3 start, vec3 pos, vec3 burst, float pull) {
    vec3 p = mix(start, pos, uIntro) * uBreath + burst * uBurst;
    vec3 d = uAttract - p;
    return p + d * exp(-dot(d, d) / (0.3 * uR2)) * uAttractK * pull;
  }`;

const nodeVert = /* glsl */ `
  ${common}
  attribute vec3 aStart;
  attribute vec3 aBurst;
  attribute float aAct;
  attribute float aTint;
  attribute float aLayer;
  uniform float uPR;
  uniform float uSize;
  uniform vec3 uWaveO;
  uniform float uWaveR;
  uniform float uWaveA;
  varying float vAct;
  varying float vTint;
  varying float vFace;
  varying float vLayer;
  void main() {
    vec3 p = place(aStart, position, aBurst, 1.0);
    // Activation wave: a shell of light expanding through the volume from where the pointer touched.
    float w = exp(-pow((length(position - uWaveO) - uWaveR) / 0.38, 2.0)) * uWaveA;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vec3 n = normalize(mat3(modelViewMatrix) * position);
    vFace = clamp(n.z * 0.5 + 0.5, 0.0, 1.0);
    vAct = max(aAct, w);
    vTint = aTint;
    vLayer = aLayer;
    gl_Position = projectionMatrix * mv;
    gl_PointSize = (uSize * (0.35 + 1.05 * vFace * vFace) * (1.0 - 0.3 * aLayer) + vAct * 5.5) * uPR * (9.0 / -mv.z);
  }`;
const nodeFrag = /* glsl */ `
  uniform vec3 uSignal;
  uniform vec3 uViolet;
  uniform vec3 uPaper;
  uniform vec3 uBlue;
  uniform vec3 uGold;
  uniform float uAlpha;
  varying float vAct;
  varying float vTint;
  varying float vFace;
  varying float vLayer;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    // A bright core and a soft glow: controlled bloom without a post-processing pass.
    float core = smoothstep(0.22, 0.0, d);
    float glow = pow(smoothstep(0.5, 0.0, d), 2.0) * 0.55;
    vec3 base = mix(uSignal, uBlue, vLayer * 0.75);
    vec3 c = vTint > 1.5 ? uGold : (vTint > 0.5 ? uViolet : base);
    c = mix(c, uPaper, 0.36 * vFace * vFace + 0.6 * vAct);
    float a = (core + glow) * min(1.0, (0.08 + 0.92 * pow(vFace, 1.6)) * uAlpha * (1.0 - 0.25 * vLayer) + vAct);
    gl_FragColor = vec4(c, a);
  }`;

const edgeVert = /* glsl */ `
  ${common}
  attribute vec3 aStart;
  attribute vec3 aBurst;
  attribute float aHot;
  attribute float aLayer;
  attribute float aDyn;
  attribute float aPhase;
  uniform float uTime;
  varying float vHot;
  varying float vFace;
  varying float vLayer;
  varying float vLife;
  void main() {
    vec3 p = place(aStart, position, aBurst, 1.0);
    vec3 n = normalize(mat3(modelViewMatrix) * position);
    vFace = clamp(n.z * 0.5 + 0.5, 0.0, 1.0);
    vHot = aHot;
    vLayer = aLayer;
    // Dynamic pathways form and dissolve slowly, each on its own rhythm.
    vLife = aDyn > 0.5 ? smoothstep(0.35, 0.8, 0.5 + 0.5 * sin(uTime * (0.18 + 0.3 * aPhase) + aPhase * 6.2831)) : 1.0;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }`;
const edgeFrag = /* glsl */ `
  uniform vec3 uSignal;
  uniform vec3 uPaper;
  uniform vec3 uBlue;
  uniform float uEdge;
  varying float vHot;
  varying float vFace;
  varying float vLayer;
  varying float vLife;
  void main() {
    vec3 c = mix(mix(uSignal, uBlue, vLayer * 0.7), uPaper, vHot * 0.6);
    float a = (0.012 + 0.3 * vFace * vFace * vFace) * uEdge * vLife * (1.0 - 0.3 * vLayer) + vHot * 0.85;
    gl_FragColor = vec4(c, a);
  }`;

const dustVert = /* glsl */ `
  ${common}
  attribute vec3 aStart;
  attribute vec3 aBurst;
  attribute float aSeed;
  uniform float uPR;
  uniform float uTime;
  varying float vTw;
  varying float vSeed;
  void main() {
    // Dust drifts slowly and is pulled hardest by the pointer.
    vec3 drift = vec3(sin(uTime * 0.21 + aSeed * 40.0), cos(uTime * 0.17 + aSeed * 23.0), sin(uTime * 0.19 + aSeed * 11.0)) * 0.05;
    vec3 p = place(aStart, position + drift, aBurst, 1.8);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vTw = 0.25 + 0.75 * pow(0.5 + 0.5 * sin(uTime * (0.6 + aSeed * 1.6) + aSeed * 40.0), 3.0);
    vSeed = aSeed;
    gl_Position = projectionMatrix * mv;
    gl_PointSize = (1.1 + 1.4 * vTw) * uPR * (9.0 / -mv.z);
  }`;
const dustFrag = /* glsl */ `
  uniform vec3 uSignal;
  uniform vec3 uViolet;
  uniform vec3 uBlue;
  uniform vec3 uGold;
  uniform float uAlpha;
  varying float vTw;
  varying float vSeed;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    vec3 c = vSeed < 0.55 ? uSignal : (vSeed < 0.82 ? uBlue : (vSeed < 0.97 ? uViolet : uGold));
    gl_FragColor = vec4(c, smoothstep(0.5, 0.05, d) * vTw * 0.55 * uAlpha);
  }`;

/** The glass shell: transparent at the centre, a soft fresnel rim (fading out at the very edge, so it reads as glass
 *  rather than a drawn circle) with a slight colour split and iridescence, and a highlight that follows the pointer. */
const shellVert = /* glsl */ `
  varying vec3 vN;
  varying vec3 vV;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vN = normalize(normalMatrix * normal);
    vV = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }`;
const shellFrag = /* glsl */ `
  uniform vec3 uSignal;
  uniform vec3 uViolet;
  uniform vec3 uGold;
  uniform vec2 uLight;
  uniform float uAlpha;
  varying vec3 vN;
  varying vec3 vV;
  void main() {
    float ndv = clamp(dot(vN, vV), 0.0, 1.0);
    // Chromatic split at the rim: each channel takes a slightly different fresnel exponent.
    vec3 fres = vec3(pow(1.0 - ndv, 2.6), pow(1.0 - ndv, 3.0), pow(1.0 - ndv, 3.5));
    vec3 irid = 0.5 + 0.5 * cos(6.2831 * (fres.g * 0.9 + vN.y * 0.12 + vec3(0.0, 0.33, 0.67)));
    vec3 rim = mix(mix(uSignal, uViolet, 0.25), irid, 0.3);
    vec3 L = normalize(vec3(uLight, 1.4));
    vec3 H = normalize(L + vV);
    // A tight highlight, not a hot spot: polished crystal reflects a small, sharp light.
    float spec = pow(max(dot(vN, H), 0.0), 260.0) * 0.6;
    float spec2 = pow(max(dot(vN, normalize(vec3(-uLight * 0.6, 1.0) + vV)), 0.0), 420.0) * 0.3;
    vec3 col = rim * (0.75 + 0.5 * fres) + vec3(spec + spec2) + uGold * spec * 0.25;
    float a = (pow(1.0 - ndv, 2.0) * smoothstep(0.0, 0.42, ndv) * 0.7 + (spec + spec2) * 0.9) * uAlpha;
    gl_FragColor = vec4(col, a);
  }`;

const haloVert = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const haloFrag = /* glsl */ `
  uniform vec3 uSignal;
  uniform float uIntro;
  uniform float uStrength;
  uniform float uCore;
  varying vec2 vUv;
  void main() {
    float d = length(vUv - 0.5);
    float nucleus = pow(smoothstep(0.17, 0.0, d), 2.2) * 0.6 * uCore;
    float body = smoothstep(0.32, 0.0, d) * 0.14;
    float aura = smoothstep(0.5, 0.3, d) * smoothstep(0.2, 0.37, d) * 0.1;
    gl_FragColor = vec4(mix(uSignal, vec3(1.0), nucleus * 0.6), (nucleus + body + aura) * uIntro * uStrength);
  }`;
const waveFrag = /* glsl */ `
  uniform vec3 uSignal;
  uniform float uAlpha;
  varying vec2 vUv;
  void main() {
    float d = length(vUv - 0.5);
    float ring = exp(-pow((d - 0.46) / 0.006, 2.0)) + 0.4 * exp(-pow((d - 0.4) / 0.011, 2.0));
    gl_FragColor = vec4(uSignal, ring * uAlpha);
  }`;
const pulseVert = /* glsl */ `
  ${common}
  attribute float aLife;
  uniform float uPR;
  varying float vLife;
  void main() {
    vLife = aLife;
    vec3 p = place(position, position, vec3(0.0), 1.0);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = 10.0 * uPR * (9.0 / -mv.z) * step(0.001, aLife);
  }`;
const pulseFrag = /* glsl */ `
  uniform vec3 uSignal;
  uniform vec3 uPaper;
  varying float vLife;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float core = smoothstep(0.16, 0.0, d);
    float glow = pow(smoothstep(0.5, 0.0, d), 2.0) * 0.7;
    gl_FragColor = vec4(mix(uSignal, uPaper, core), (core + glow) * vLife);
  }`;

function useCore(q: Quality) {
  return useMemo(() => {
    const radii = [1, 0.78, 0.56, 0.34];
    const shells = q.shells.map((count, k) => buildSphere({ count, radius: R * radii[k], seed: 7 + k * 12, neighbours: k === 0 ? 3 : 2 }));
    const n = shells.reduce((s, sh) => s + sh.nodes.length, 0);
    const pos = new Float32Array(n * 3);
    const start = new Float32Array(n * 3);
    const tint = new Float32Array(n);
    const layer = new Float32Array(n);
    const offsets: number[] = [];
    const rand = rng(101);
    let i = 0;
    shells.forEach((sh, k) => {
      offsets.push(i);
      sh.nodes.forEach((p) => {
        pos.set([p.x, p.y, p.z], i * 3);
        start.set(p.scatter, i * 3);
        // Cyan and electric blue, violet now and then, gold rarely: the selective highlight.
        tint[i] = rand() < 0.03 ? 2 : p.tint;
        layer[i] = k / (radii.length - 1);
        i++;
      });
    });
    const edges: [number, number][] = [];
    shells.forEach((sh, k) => sh.edges.forEach(([a, b]) => edges.push([offsets[k] + a, offsets[k] + b])));
    // Pathways between layers: each neuron reaches its two nearest neurons in the next shell out.
    for (let k = 1; k < shells.length; k++) {
      const inner = shells[k].nodes;
      const outer = shells[k - 1].nodes;
      inner.forEach((a, ai) => {
        const near = outer
          .map((b, bi) => ({ bi, d: (a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2 }))
          .sort((p, r) => p.d - r.d)
          .slice(0, 2);
        near.forEach(({ bi }) => edges.push([offsets[k] + ai, offsets[k - 1] + bi]));
      });
    }
    const burst = burstVectors(pos, rng(37), [1.3, 3.6]);
    for (let j = 0; j < burst.length; j++) burst[j] *= R;

    // Dust through the volume (and a little beyond the shell, as an aura).
    const D = q.dust;
    const dPos = new Float32Array(D * 3);
    const dStart = new Float32Array(D * 3);
    const dSeed = new Float32Array(D);
    const dr = rng(211);
    for (let j = 0; j < D; j++) {
      const [ux, uy, uz] = randomUnit(dr);
      const r = R * Math.pow(dr(), 0.6) * 1.15;
      dPos.set([ux * r, uy * r, uz * r], j * 3);
      const s = 2.5 + dr() * 3;
      dStart.set([ux * r * s - (2 + dr() * 6), uy * r * s * 0.8, uz * r * s], j * 3);
      dSeed[j] = dr();
    }
    const dBurst = burstVectors(dPos, rng(53), [1.5, 4.2]);
    for (let j = 0; j < dBurst.length; j++) dBurst[j] *= R;
    return { n, pos, start, tint, layer, edges, burst, outerCount: shells[0].nodes.length, dust: { pos: dPos, start: dStart, seed: dSeed, burst: dBurst } };
  }, [q]);
}

function NeuralCore({ shared, quality }: { shared: React.RefObject<Shared>; quality: Quality }) {
  const { camera, size, gl, setDpr } = useThree();
  const group = useRef<THREE.Group>(null);
  const halo = useRef<THREE.Mesh>(null);
  const wave = useRef<THREE.Mesh>(null);
  const shell = useRef<THREE.Mesh>(null);
  const [light, setLight] = useState(false);
  const core = useCore(quality);

  const g = useMemo(() => {
    const { n, pos, start, tint, layer, edges, burst, dust } = core;
    const act = new Float32Array(n);
    const nodeGeo = new THREE.BufferGeometry();
    nodeGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    nodeGeo.setAttribute("aStart", new THREE.BufferAttribute(start, 3));
    nodeGeo.setAttribute("aBurst", new THREE.BufferAttribute(burst, 3));
    nodeGeo.setAttribute("aTint", new THREE.BufferAttribute(tint, 1));
    nodeGeo.setAttribute("aLayer", new THREE.BufferAttribute(layer, 1));
    nodeGeo.setAttribute("aAct", new THREE.BufferAttribute(act, 1));

    const E = edges.length;
    const ep = new Float32Array(E * 6);
    const es = new Float32Array(E * 6);
    const eb = new Float32Array(E * 6);
    const el = new Float32Array(E * 2);
    const ed = new Float32Array(E * 2);
    const eph = new Float32Array(E * 2);
    const er = rng(77);
    const pair = (src: Float32Array, a: number, b: number) => [src[a * 3], src[a * 3 + 1], src[a * 3 + 2], src[b * 3], src[b * 3 + 1], src[b * 3 + 2]];
    edges.forEach(([a, b], i) => {
      ep.set(pair(pos, a, b), i * 6);
      es.set(pair(start, a, b), i * 6);
      eb.set(pair(burst, a, b), i * 6);
      el.set([layer[a], layer[b]], i * 2);
      const dyn = er() < 0.4 ? 1 : 0; // four in ten pathways form and fade over time
      const ph = er();
      ed.set([dyn, dyn], i * 2);
      eph.set([ph, ph], i * 2);
    });
    const hot = new Float32Array(E * 2);
    const edgeGeo = new THREE.BufferGeometry();
    edgeGeo.setAttribute("position", new THREE.BufferAttribute(ep, 3));
    edgeGeo.setAttribute("aStart", new THREE.BufferAttribute(es, 3));
    edgeGeo.setAttribute("aBurst", new THREE.BufferAttribute(eb, 3));
    edgeGeo.setAttribute("aLayer", new THREE.BufferAttribute(el, 1));
    edgeGeo.setAttribute("aDyn", new THREE.BufferAttribute(ed, 1));
    edgeGeo.setAttribute("aPhase", new THREE.BufferAttribute(eph, 1));
    edgeGeo.setAttribute("aHot", new THREE.BufferAttribute(hot, 1));

    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute("position", new THREE.BufferAttribute(dust.pos, 3));
    dustGeo.setAttribute("aStart", new THREE.BufferAttribute(dust.start, 3));
    dustGeo.setAttribute("aBurst", new THREE.BufferAttribute(dust.burst, 3));
    dustGeo.setAttribute("aSeed", new THREE.BufferAttribute(dust.seed, 1));

    const P = quality.pulses;
    const pulseGeo = new THREE.BufferGeometry();
    pulseGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(P * 3), 3));
    pulseGeo.setAttribute("aLife", new THREE.BufferAttribute(new Float32Array(P), 1));

    const out: number[][] = Array.from({ length: n }, () => []);
    edges.forEach(([a, b], i) => {
      out[a].push(i);
      out[b].push(i);
    });
    const pulses = Array.from({ length: P }, () => ({ edge: -1, from: 0, t: 0, speed: 1 }));
    return { nodeGeo, edgeGeo, dustGeo, pulseGeo, act, hot, out, pulses, edges };
  }, [core, quality]);

  const u = useMemo(() => {
    const pr = { value: Math.min(gl.getPixelRatio(), quality.dpr) };
    const c = () => ({ value: new THREE.Color() });
    const placeU = () => ({ uIntro: { value: 0 }, uBurst: { value: 0 }, uBreath: { value: 1 }, uAttract: { value: new THREE.Vector3() }, uAttractK: { value: 0 }, uR2: { value: R * R } });
    return {
      node: { ...placeU(), uPR: pr, uSize: { value: 3.5 }, uSignal: c(), uViolet: c(), uPaper: c(), uBlue: c(), uGold: c(), uAlpha: { value: 1 }, uWaveO: { value: new THREE.Vector3() }, uWaveR: { value: 0 }, uWaveA: { value: 0 } },
      edge: { ...placeU(), uTime: { value: 0 }, uSignal: c(), uPaper: c(), uBlue: c(), uEdge: { value: 0 } },
      dust: { ...placeU(), uPR: pr, uTime: { value: 0 }, uSignal: c(), uViolet: c(), uBlue: c(), uGold: c(), uAlpha: { value: 1 } },
      halo: { uSignal: c(), uIntro: { value: 0 }, uStrength: { value: 1 }, uCore: { value: 1 } },
      pulse: { ...placeU(), uPR: pr, uSignal: c(), uPaper: c() },
      wave: { uSignal: c(), uAlpha: { value: 0 } },
      shell: { uSignal: c(), uViolet: c(), uGold: c(), uLight: { value: new THREE.Vector2(0.4, 0.5) }, uAlpha: { value: 0 } },
    };
  }, [gl, quality]);

  // R3F gives each material its own copy of the uniforms object, so per-frame values are written into the live
  // materials (collected by ref), never into the template objects above.
  const mats = useRef<(THREE.ShaderMaterial | null)[]>([]);
  const reg = (i: number) => (m: THREE.ShaderMaterial | null) => {
    mats.current[i] = m;
  };
  const setU = (name: string, val: number | THREE.Color | THREE.Vector3 | THREE.Vector2) => {
    for (const m of mats.current) {
      const uni = m?.uniforms[name];
      if (!uni) continue;
      if (typeof val === "number") uni.value = val;
      else (uni.value as { copy: (v: unknown) => void }).copy(val);
    }
  };
  const setFor = (i: number, name: string, val: number) => {
    const uni = mats.current[i]?.uniforms[name];
    if (uni) uni.value = val;
  };
  const spawn = (edge: number, from: number, speed = 1) => {
    const slot = g.pulses.find((p) => p.edge < 0);
    if (slot) Object.assign(slot, { edge, from, t: 0, speed });
  };
  const tmp = useMemo(
    () => ({ v: new THREE.Vector3(), w: new THREE.Vector3(), ray: new THREE.Raycaster(), ndc: new THREE.Vector2(), sphere: new THREE.Sphere(), hit: new THREE.Vector3(), gold: new THREE.Color(GOLD), blue: new THREE.Color(BLUE) }),
    [],
  );
  const sm = useRef({ p: 0, rx: 0, ry: 0, start: 0, b: 0, hover: 0, state: 0, nextThink: 6, thinkUntil: 0, waveT: 9, lastWave: -9, attract: 0, slow: 0, frames: 0, lowered: false });

  useFrame((_, dt) => {
    const s = shared.current;
    const grp = group.current;
    if (!grp) return;
    const d = Math.min(dt, 1 / 30);
    const st = sm.current;
    const now = performance.now();
    // The static sphere ignites with the page (globals.css); joining later, this one starts as far into its own
    // arrival as the page is old, so it takes over already formed instead of re-forming from a scattered cloud.
    if (!st.start) st.start = now - Math.min(2.7, Math.max(0, (now / 1000 - 0.5) * 2.2)) * 1000;
    const t = (now - st.start) / 1000;

    // Adaptive resolution: if frames run long for a couple of seconds, drop to 1× pixels.
    if (!st.lowered) {
      st.frames++;
      if (dt > 1 / 40) st.slow++;
      if (st.frames > 150) {
        if (st.slow > 90) {
          setDpr(1);
          st.lowered = true;
        }
        st.frames = 0;
        st.slow = 0;
      }
    }

    if (s.light !== light) setLight(s.light);
    setU("uSignal", s.colors.signal);
    setU("uViolet", s.colors.violet);
    setU("uPaper", s.colors.paper);
    setU("uBlue", s.light ? s.colors.signal : tmp.blue);
    setU("uGold", s.light ? s.colors.violet : tmp.gold);
    setU("uTime", t);
    // A glowing core only reads as light on the dark theme; on silver it turns into a grey smudge.
    setU("uCore", s.light ? 0.12 : 1);

    // Scroll burst (first half-screen), eased so an anchor jump still plays as a burst.
    const target = THREE.MathUtils.clamp((s.scroll - 0.05) / 0.5, 0, 1);
    st.b += (target - st.b) * Math.min(1, d * 7);
    if (Math.abs(target - st.b) < 0.0005) st.b = target;
    const b = st.b;
    const k = Math.min(1, t / 2.8);
    const intro = 1 - Math.pow(1 - k, 3);
    const ready = intro > 0.95 && b < 0.03;

    // States: idle → processing (a periodic burst of reasoning) → activated (pointer on the sphere).
    if (ready && t > st.nextThink) {
      st.thinkUntil = t + 2.4;
      st.nextThink = t + 7 + Math.random() * 4;
    }
    const thinking = t < st.thinkUntil ? 1 : 0;
    st.state += ((st.hover > 0.5 ? 2 : thinking) - st.state) * Math.min(1, d * 2.5);
    const energy = Math.min(1, st.state / 1.2);

    setU("uStrength", (s.light ? 0.6 : 0.8) * (Math.pow(1 - b, 1.5) + (s.light ? 0.35 : 0.7) * burstFlash(b)) * (1 + 0.25 * energy));
    setU("uBurst", burstEase(b));
    setU("uIntro", intro);
    setU("uBreath", 1 + 0.012 * Math.sin(t * 1.1) + 0.008 * energy * Math.sin(t * 7));
    setU("uEdge", THREE.MathUtils.smoothstep(intro, 0.55, 1) * (1 - THREE.MathUtils.smoothstep(b, 0, 0.28)) * (1 + 0.35 * energy));
    const life = 1 - 0.5 * THREE.MathUtils.smoothstep(b, 0.5, 1);
    setFor(3, "uAlpha", life * (1 + 0.2 * energy));
    setFor(1, "uAlpha", life);
    setFor(6, "uAlpha", intro * (1 - THREE.MathUtils.smoothstep(b, 0, 0.35)) * (s.light ? 0.7 : 1));

    // Placement: right side on wide screens, top-centre on tall ones (same footprint as the SVG fallback), with a
    // gentle parallax: it rises at a quarter of the scroll speed.
    st.p += (s.progress - st.p) * Math.min(1, d * 3);
    const W = size.width;
    const H = size.height;
    const halfH = 9 * Math.tan(THREE.MathUtils.degToRad(17.5));
    const halfW = halfH * (W / H);
    const tall = W <= 1023 && W / H < 1;
    const cx = tall ? 0.5 : 0.71;
    const cy = tall ? 0.3 : 0.48;
    const rPx = 0.46 * (tall ? Math.min(0.92 * W, 520) : Math.min(0.38 * W, 0.66 * H));
    const fit = (rPx * ((2 * halfH) / H)) / R;
    const leave = Math.min(1, st.p);
    const parallax = Math.min(s.scroll, 1.5) * halfH * 0.5;
    grp.position.set((cx - 0.5) * 2 * halfW + leave * (tall ? 0 : 0.6), (0.5 - cy) * 2 * halfH - leave * 0.3 + parallax, -leave * 1.2);
    grp.scale.setScalar(fit * (1 - leave * 0.1));
    const pxY = cy * H - (parallax / (2 * halfH)) * H;
    s.screen = { x: cx * W, y: pxY, r: rPx };

    // Rotation: slow drift (faster while processing), the pointer tilts it, a drag spins it with inertia.
    const px = s.pointer.active ? s.pointer.x : 0;
    const py = s.pointer.active ? s.pointer.y : 0;
    st.ry += (px * 0.45 - st.ry) * Math.min(1, d * 2.5);
    st.rx += (-py * 0.3 - st.rx) * Math.min(1, d * 2.5);
    const dr = s.drag;
    if (!dr.active) {
      dr.vx *= 0.94;
      dr.vy *= 0.94;
      dr.ry += dr.vx;
      dr.rx = THREE.MathUtils.clamp(dr.rx + dr.vy, -0.8, 0.8);
    }
    grp.rotation.set(0.32 + st.rx + dr.rx, t * (0.07 + 0.06 * energy) + st.p * 1.3 + st.ry + dr.ry, 0.08);
    grp.updateMatrixWorld();
    for (const m of [halo.current, wave.current]) {
      if (!m) continue;
      m.position.copy(grp.position);
      m.quaternion.copy(camera.quaternion);
    }
    halo.current?.scale.setScalar(grp.scale.x);
    if (shell.current) {
      shell.current.position.copy(grp.position);
      shell.current.scale.setScalar(grp.scale.x);
    }
    if (wave.current) {
      const on = b > 0.01 && b < 0.97;
      wave.current.visible = on;
      if (on) {
        wave.current.scale.setScalar(grp.scale.x * (1 + 1.6 * burstEase(b)));
        setFor(5, "uAlpha", Math.pow(1 - b, 1.3) * (s.light ? 0.35 : 0.5));
      }
    }

    // Pointer: hover over the sphere, gravity toward the pointer, and the light on the glass shell.
    const sx0 = s.pointer.active ? s.pointer.px : -1e4;
    const sy0 = s.pointer.active ? s.pointer.py : -1e4;
    const onSphere = ready && Math.hypot(sx0 - s.screen.x, sy0 - s.screen.y) < s.screen.r * 1.05;
    st.hover += ((onSphere ? 1 : 0) - st.hover) * Math.min(1, d * 4);
    setU("uLight", tmp.ndc.set(THREE.MathUtils.clamp(px * 1.4 - 0.2, -1, 1), THREE.MathUtils.clamp(py * 1.4 + 0.4, -1, 1)));
    st.attract += ((s.pointer.active && ready ? (onSphere ? 0.22 : 0.08) : 0) - st.attract) * Math.min(1, d * 3);
    setU("uAttractK", st.attract);
    if (s.pointer.active) {
      tmp.ray.setFromCamera(tmp.ndc.set(px, py), camera);
      // The point on the pointer's ray closest to the sphere's centre, in the sphere's own space.
      tmp.ray.ray.closestPointToPoint(grp.position, tmp.w);
      grp.worldToLocal(tmp.v.copy(tmp.w));
      setU("uAttract", tmp.v.clampLength(0, R * 1.1));
      // Hover sends an activation wave from where the pointer meets the sphere, then again every 1.6 s.
      if (onSphere && t - st.lastWave > 1.6) {
        tmp.sphere.set(grp.position, R * grp.scale.x);
        if (tmp.ray.ray.intersectSphere(tmp.sphere, tmp.hit)) {
          grp.worldToLocal(tmp.hit);
          const uni = mats.current[3]?.uniforms.uWaveO;
          if (uni) (uni.value as THREE.Vector3).copy(tmp.hit);
          st.waveT = 0;
          st.lastWave = t;
        }
      }
    }
    st.waveT += d;
    setFor(3, "uWaveR", st.waveT * R * 1.9);
    setFor(3, "uWaveA", Math.max(0, 1 - st.waveT / 1.4) * 0.9);

    // Neurons near the pointer light up and fire along their pathways (outer shell, where the pointer can reach).
    const sx1 = ((px + 1) / 2) * size.width;
    const sy1 = ((1 - py) / 2) * size.height;
    for (let i = 0; i < core.n; i++) {
      let tgt = 0;
      if (i < core.outerCount && s.pointer.active && ready) {
        tmp.v.set(core.pos[i * 3], core.pos[i * 3 + 1], core.pos[i * 3 + 2]).applyMatrix4(grp.matrixWorld);
        const facing = tmp.v.z - grp.position.z > 0;
        tmp.v.project(camera);
        const dist = Math.hypot(((tmp.v.x + 1) / 2) * size.width - sx1, ((1 - tmp.v.y) / 2) * size.height - sy1);
        if (facing && dist < 110) tgt = 1 - dist / 110;
      }
      if (tgt > 0.7 && g.act[i] < 0.3) {
        const e = g.out[i];
        if (e.length) spawn(e[(i * 7 + Math.floor(t * 10)) % e.length], i);
      }
      g.act[i] = Math.max(tgt * 0.9, g.act[i] - d * 0.8);
    }
    // Ambient reasoning: impulses start at random neurons; more of them while processing or activated.
    if (ready && Math.random() < d * (1.8 + 6 * energy)) {
      const i = Math.floor(Math.random() * core.n);
      g.act[i] = 0.85;
      const e = g.out[i];
      if (e.length) spawn(e[Math.floor(Math.random() * e.length)], i, 0.8 + 0.6 * energy);
    }
    if (ready && s.scrollImpulse > 0.5) {
      for (let c = 0; c < Math.min(5, Math.floor(s.scrollImpulse)); c++) {
        const i = Math.floor(Math.random() * core.n);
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
      if (st.b > 0.02) p.edge = -1; // signals stop once the sphere bursts
      if (p.edge < 0) {
        pl[k2] = 0;
        return;
      }
      p.t += d * 1.6 * p.speed;
      const [a, bb] = g.edges[p.edge];
      const from = p.from === a ? a : bb;
      const to = from === a ? bb : a;
      const tt = Math.min(1, p.t);
      for (let c = 0; c < 3; c++) pp[k2 * 3 + c] = core.pos[from * 3 + c] + (core.pos[to * 3 + c] - core.pos[from * 3 + c]) * tt;
      pl[k2] = 1;
      g.hot[p.edge * 2] = Math.max(g.hot[p.edge * 2], 0.9);
      g.hot[p.edge * 2 + 1] = Math.max(g.hot[p.edge * 2 + 1], 0.9);
      if (p.t >= 1) {
        g.act[to] = Math.max(g.act[to], 0.75);
        const came = p.edge;
        p.edge = -1;
        // Cascades: an impulse that arrives usually continues, more often when the core is busy.
        const next = g.out[to].filter((x) => x !== came);
        if (next.length && Math.random() < 0.55 + 0.25 * energy) spawn(next[Math.floor(Math.random() * next.length)], to, p.speed);
      }
    });

    g.nodeGeo.attributes.aAct.needsUpdate = true;
    g.edgeGeo.attributes.aHot.needsUpdate = true;
    g.pulseGeo.attributes.position.needsUpdate = true;
    g.pulseGeo.attributes.aLife.needsUpdate = true;
  });

  const blending = light ? THREE.NormalBlending : THREE.AdditiveBlending;
  const mat = (i: number, key: string, vs: string, fs: string, uniforms: Record<string, THREE.IUniform>) => (
    <shaderMaterial key={`${key}${light}`} ref={reg(i)} vertexShader={vs} fragmentShader={fs} uniforms={uniforms} transparent depthWrite={false} blending={blending} />
  );
  return (
    <>
      <mesh ref={halo} renderOrder={-2}>
        <planeGeometry args={[R * 3.2, R * 3.2]} />
        {mat(0, "h", haloVert, haloFrag, u.halo)}
      </mesh>
      <group ref={group}>
        <points geometry={g.dustGeo} frustumCulled={false}>
          {mat(1, "d", dustVert, dustFrag, u.dust)}
        </points>
        <lineSegments geometry={g.edgeGeo} frustumCulled={false}>
          {mat(2, "e", edgeVert, edgeFrag, u.edge)}
        </lineSegments>
        <points geometry={g.nodeGeo} frustumCulled={false}>
          {mat(3, "n", nodeVert, nodeFrag, u.node)}
        </points>
        <points geometry={g.pulseGeo} frustumCulled={false}>
          {mat(4, "p", pulseVert, pulseFrag, u.pulse)}
        </points>
      </group>
      <mesh ref={shell} renderOrder={2}>
        <sphereGeometry args={[R * 1.07, 64, 48]} />
        {mat(6, "s", shellVert, shellFrag, u.shell)}
      </mesh>
      <mesh ref={wave} visible={false} renderOrder={-1}>
        <planeGeometry args={[R * 2.2, R * 2.2]} />
        {mat(5, "w", haloVert, waveFrag, u.wave)}
      </mesh>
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

const INTERACTIVE = "a, button, input, select, textarea, label, summary, [role=button], [role=tab], [contenteditable]";

export default function SphereScene({ onReady }: { onReady?: () => void }) {
  const shared = useRef<Shared>({
    progress: 0,
    pointer: { x: 0, y: 0, px: -1e4, py: -1e4, active: false },
    drag: { active: false, lastX: 0, lastY: 0, vx: 0, vy: 0, rx: 0, ry: 0 },
    screen: { x: 0, y: 0, r: 0 },
    scrollImpulse: 0,
    scroll: 0,
    colors: { signal: new THREE.Color(), violet: new THREE.Color(), paper: new THREE.Color(), blue: new THREE.Color(BLUE), gold: new THREE.Color(GOLD) },
    light: false,
  });
  const [visible, setVisible] = useState(true);
  const [quality] = useState<Quality>(() => (typeof navigator === "undefined" ? { shells: [460, 300, 190, 110], dust: 1500, pulses: 200, dpr: 1.25 } : pickQuality()));

  useEffect(() => {
    const s = shared.current;
    readColors(s);
    const mo = new MutationObserver(() => readColors(s));
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    // Pause when the tab is hidden, or while the Experience section's own particle system is on screen.
    const onVis = () => setVisible(!document.hidden && !document.documentElement.classList.contains("xp-active"));
    document.addEventListener("visibilitychange", onVis);
    const xp = new MutationObserver(onVis);
    xp.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

    let lastY = window.scrollY;
    const onScroll = () => {
      const mid = window.scrollY + window.innerHeight * 0.5;
      let prog = 0;
      document.querySelectorAll<HTMLElement>("[data-layer]").forEach((el, i) => {
        if (mid >= el.offsetTop) prog = i + Math.min(1, (mid - el.offsetTop) / (el.offsetHeight || 1)) - 0.5;
      });
      s.progress = Math.max(0, prog);
      s.scrollImpulse += Math.abs(window.scrollY - lastY) / 80;
      s.scroll = window.scrollY / window.innerHeight;
      lastY = window.scrollY;
    };
    const onMove = (e: PointerEvent) => {
      s.pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      s.pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
      s.pointer.px = e.clientX;
      s.pointer.py = e.clientY;
      s.pointer.active = e.pointerType === "mouse" || e.pointerType === "pen";
      const dr = s.drag;
      if (dr.active) {
        dr.vx = (e.clientX - dr.lastX) * 0.006;
        dr.vy = (e.clientY - dr.lastY) * 0.004;
        dr.ry += dr.vx;
        dr.rx = Math.max(-0.8, Math.min(0.8, dr.rx + dr.vy));
        dr.lastX = e.clientX;
        dr.lastY = e.clientY;
      }
    };
    // Drag to rotate: only when the press lands on the sphere itself, not on any control or text link.
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0 || (e.target instanceof Element && e.target.closest(INTERACTIVE))) return;
      if (window.scrollY > window.innerHeight * 0.3) return;
      if (Math.hypot(e.clientX - s.screen.x, e.clientY - s.screen.y) > s.screen.r) return;
      Object.assign(s.drag, { active: true, lastX: e.clientX, lastY: e.clientY, vx: 0, vy: 0 });
      document.documentElement.classList.add("sphere-dragging");
    };
    const onUp = () => {
      s.drag.active = false;
      document.documentElement.classList.remove("sphere-dragging");
    };
    const onLeave = () => (s.pointer.active = false);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    document.addEventListener("pointerleave", onLeave);
    return () => {
      mo.disconnect();
      xp.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      document.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return (
    <Canvas
      dpr={[1, quality.dpr]}
      camera={{ fov: 35, near: 0.1, far: 100, position: [0, 0, 9] }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      frameloop={visible ? "always" : "never"}
      onCreated={() => onReady?.()}
      aria-hidden
    >
      <NeuralCore shared={shared} quality={quality} />
    </Canvas>
  );
}
