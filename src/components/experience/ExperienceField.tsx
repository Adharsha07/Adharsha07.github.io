"use client";
/* eslint-disable react-hooks/immutability, react-hooks/purity, react-hooks/refs -- The React Compiler rules cannot
   tell that useFrame callbacks run once per animation frame, not during render. Buffers, uniforms and the group
   transform are mutated there on purpose (the standard R3F pattern: no React state per frame); Math.random and
   performance.now drive the animation; material refs are collected by ref callbacks and only read in useFrame. */

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { CaseSlug } from "@/content/caseStudies";
import { ACCENT, buildFormations, type FormationId } from "@/lib/experienceFormations";
import { rng } from "@/lib/sphere";
import type { Quality } from "@/lib/experienceQuality";

/**
 * The Experience section's persistent particle field (one WebGL canvas for the whole section). The same particles
 * are the neural sphere and every company formation: a transition re-targets them, a spring drives the progress, and
 * each particle travels on its own staggered schedule along a curved path. Connections of the old formation stretch
 * and fade while the new ones form; energy pulses run along the connections. Nothing here sets React state per frame:
 * the parent steers it through the mutable `FieldControl` object.
 */

/** A box in page pixels (document coordinates, so it stays put while the canvas itself moves or resizes). */
export type Frame = { x: number; y: number; w: number; h: number; /** draw dimmed behind the text */ dim?: boolean };

export type FieldControl = {
  target: FormationId;
  hover: CaseSlug | null;
  /** Card centre in page pixels, for attraction and lighting. */
  point: { x: number; y: number } | null;
  /** Set to 1 on a click; decays in the frame loop. */
  pulse: number;
  /**
   * How the next change of `target` travels: 1 dives forward (the old formation streaks out past the camera and the
   * new one rises out of the depth), −1 surfaces back out (the reverse), a fraction is a shallower dive, 0 a plain
   * morph. Set it with `target`; the field consumes it.
   */
  dive: number;
  /** The case study is open: the formation moves to `frameOpen` (beside the text, or dimmed behind it). */
  immersive: boolean;
  /** Where the formation sits: the space between the cards, and beside the open case study. */
  frame: Frame | null;
  frameOpen: Frame | null;
  /** One-shot: move the formation to this point (page pixels) at this radius before it goes on, e.g. onto the card
   *  just opened when the sphere itself is scrolled off screen, so the dive starts where the visitor is looking. */
  from?: { x: number; y: number; r: number } | null;
  /** Index of the case-study section in view, for a subtle per-section response. */
  section: number;
  reduce: boolean;
  /** Set by the field: asks for a frame when rendering on demand (reduced motion). */
  wake?: () => void;
  /** Element (over the canvas, same box) where the field places labels for a formation's named points. */
  labelHost?: HTMLElement | null;
};

/** How each formation is presented: camera tilt, and either a slow spin (the sphere) or a gentle sway. */
const VIEW: Record<FormationId, { rx: number; spin: number; sway: number }> = {
  sphere: { rx: 0.28, spin: 0.09, sway: 0 },
  hca: { rx: 0.26, spin: 0, sway: 0.55 },
  fiserv: { rx: 0.5, spin: 0, sway: 0.45 },
  "la-county": { rx: 0.3, spin: 0, sway: 0.5 },
  ups: { rx: 0.6, spin: 0, sway: 0.4 },
  apollo: { rx: 0.14, spin: 0, sway: 0.32 },
};
const HALF_H = 7 * Math.tan(THREE.MathUtils.degToRad(17.5)); // half the view height at z = 0 (camera z 7, fov 35)
const MAX_PPU = 320; // largest formation unit, in CSS pixels

const STAGGER = 0.35; // each particle starts at seed × STAGGER of the way through the progress
const SPAN = 1 - STAGGER;
/** CPU twin of the shader's orbitAt: particle i of P turned by its orbit (O: centre, speed; X: axis) at time t. */
function orbitPoint(P: Float32Array, O: Float32Array, X: Float32Array, i: number, t: number, out: number[]) {
  const i3 = i * 3;
  const i4 = i * 4;
  const w = O[i4 + 3];
  if (w === 0) {
    out[0] = P[i3];
    out[1] = P[i3 + 1];
    out[2] = P[i3 + 2];
    return;
  }
  const c = Math.cos(t * w);
  const sn = Math.sin(t * w);
  const vx = P[i3] - O[i4];
  const vy = P[i3 + 1] - O[i4 + 1];
  const vz = P[i3 + 2] - O[i4 + 2];
  const kx = X[i4];
  const ky = X[i4 + 1];
  const kz = X[i4 + 2];
  const d = (kx * vx + ky * vy + kz * vz) * (1 - c);
  out[0] = O[i4] + vx * c + (ky * vz - kz * vy) * sn + kx * d;
  out[1] = O[i4 + 1] + vy * c + (kz * vx - kx * vz) * sn + ky * d;
  out[2] = O[i4 + 2] + vz * c + (kx * vy - ky * vx) * sn + kz * d;
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// The dive (see FieldControl.dive). Scales are relative to the formation's centre, which for a perspective camera is
// the same as flying the camera toward it: FAR carries a particle out past the lens, DEEP shrinks one to a point in the
// distance. Each particle swaps formations halfway along its own progress, while it is off screen or at that point.
const DIVE_FAR = 8;
const DIVE_DEEP = 0.035;
const DIVE_JITTER = 0.06;
/** CPU twin of the shader's dive path: the scale for progress p, whether the particle is on its new formation yet,
 *  and the progress through that half. */
function divePath(p: number, dive: number): [k: number, second: boolean, q: number] {
  const d = Math.abs(dive);
  const far = 1 + DIVE_FAR * d;
  const deep = Math.pow(DIVE_DEEP, d);
  if (p < 0.5) {
    const q = p * 2;
    return [Math.pow(dive > 0 ? far : deep, q * q), false, q];
  }
  const q = p * 2 - 1;
  const e = 1 - (1 - q) * (1 - q) * (1 - q);
  return [Math.pow(dive > 0 ? deep : far, 1 - e), true, q];
}

const COMMON = /* glsl */ `
  attribute vec3 aFrom;
  attribute vec3 aTo;
  attribute float aSeed;
  uniform float uMix;
  uniform float uTime;
  uniform vec3 uAttract;
  uniform float uAttractK;
  uniform float uDive;
  float gFade = 1.0; // how visible the particle is on its dive path (set by travelBetween)
  float progress() { float s = aSeed * ${STAGGER.toFixed(2)}; return smoothstep(s, s + ${SPAN.toFixed(2)}, uMix); }
  vec3 jitter() { return vec3(sin(aSeed * 91.0 + uTime * 0.7), cos(aSeed * 53.0 + uTime * 0.6), sin(aSeed * 27.0 - uTime * 0.5)); }
  // Position mid-flight. A plain morph interpolates, then swirls off the straight line so every particle travels a
  // curve. A dive (uDive > 0) flies through: the old formation streaks outward past the camera, accelerating, and the
  // new one rises out of a point deep ahead and slows into place; surfacing (uDive < 0) runs the same path in reverse.
  // (retarget() bakes both paths on the CPU when a transition is interrupted: divePath above.)
  vec3 travelBetween(vec3 a, vec3 b, float p) {
    gFade = 1.0;
    if (uDive == 0.0) {
      return mix(a, b, p) + jitter() * sin(p * 3.14159) * 0.32;
    }
    float d = abs(uDive);
    float far = 1.0 + ${DIVE_FAR.toFixed(1)} * d;
    float deep = pow(${DIVE_DEEP}, d);
    if (p < 0.5) {
      float q = p * 2.0;
      float k = pow(uDive > 0.0 ? far : deep, q * q);
      if (uDive < 0.0) gFade = 1.0 - smoothstep(0.6, 1.0, q); // receding into the distance
      return a * k + jitter() * ${DIVE_JITTER} * q * k;
    }
    float q = p * 2.0 - 1.0;
    float e = 1.0 - (1.0 - q) * (1.0 - q) * (1.0 - q);
    float k = pow(uDive > 0.0 ? deep : far, 1.0 - e);
    if (uDive > 0.0) gFade = smoothstep(0.0, 0.3, q); // emerging from the distance
    return b * k + jitter() * ${DIVE_JITTER} * (1.0 - q) * k;
  }
  vec3 travel(float p) { return travelBetween(aFrom, aTo, p); }`;

const pointVert = /* glsl */ `
  ${COMMON}
  attribute vec3 aColFrom;
  attribute vec3 aColTo;
  attribute vec3 aFlowFrom;
  attribute vec3 aFlowTo;
  attribute vec4 aOrbitFrom; // orbit centre xyz, angular speed
  attribute vec4 aOrbitTo;
  attribute vec4 aAxisFrom; // orbit axis xyz, wave weight
  attribute vec4 aAxisTo;
  attribute float aSize;
  uniform float uPR;
  uniform float uSize;
  uniform vec3 uTint;
  uniform float uTintAmt;
  uniform float uHot;
  varying vec3 vCol;
  varying float vAlpha;
  vec3 orbitAt(vec3 q, vec4 o, vec4 ax) {
    if (o.w == 0.0) return q;
    float a = uTime * o.w;
    float c = cos(a);
    float s = sin(a);
    vec3 v = q - o.xyz;
    return o.xyz + v * c + cross(ax.xyz, v) * s + ax.xyz * dot(ax.xyz, v) * (1.0 - c);
  }
  void main() {
    float p = progress();
    // Each end of the journey turns on its own orbit (context rings circling an agent), then the particle travels.
    vec3 pos = travelBetween(orbitAt(aFrom, aOrbitFrom, aAxisFrom), orbitAt(aTo, aOrbitTo, aAxisTo), p);
    // Streams: slide back and forth along the formation's flow vector (routes, pipes, spokes).
    pos += mix(aFlowFrom, aFlowTo, p) * (fract(uTime * 0.16 + aSeed * 7.13) - 0.5) * 2.0;
    // Waves: demand and statistical surfaces ripple.
    float wave = mix(aAxisFrom.w, aAxisTo.w, p);
    pos.y += wave * sin(pos.x * 3.2 + pos.z * 2.1 + uTime * 1.3) * 0.09;
    // Breathing.
    pos += 0.012 * vec3(sin(uTime * 0.9 + aSeed * 40.0), cos(uTime * 0.8 + aSeed * 33.0), sin(uTime * 0.7 + aSeed * 21.0));
    // Gravity toward the hovered or selected card.
    vec3 d = uAttract - pos;
    float near = exp(-dot(d, d) / 0.4);
    pos += d * near * uAttractK;
    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mv;
    float depth = clamp((mv.z + 8.6) / 3.2, 0.0, 1.0);
    float dist = max(-mv.z, 0.05);
    // Capped, so a particle flying past the lens on a dive does not fill the screen.
    gl_PointSize = min(aSize * uSize * (0.55 + 0.65 * depth) * (1.0 + near * uAttractK * 3.0 + uHot * 0.25) * (9.0 / dist), 46.0) * uPR;
    vec3 col = mix(aColFrom, aColTo, p);
    col = mix(col, uTint, uTintAmt);
    vCol = col + near * uAttractK * 0.9;
    // Particles fade as they reach the lens (a dive carries them past it), and as they leave or enter the far point.
    vAlpha = (0.3 + 0.7 * depth) * gFade * smoothstep(0.4, 2.2, dist);
  }`;
const pointFrag = /* glsl */ `
  uniform float uAlpha;
  uniform float uLight;
  varying vec3 vCol;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float core = smoothstep(0.22, 0.0, d);
    float glow = pow(smoothstep(0.5, 0.0, d), 2.0) * 0.55;
    vec3 c = mix(vCol, vCol * 0.45, uLight);
    gl_FragColor = vec4(c, (core + glow) * vAlpha * uAlpha);
  }`;

const edgeVert = /* glsl */ `
  ${COMMON}
  attribute vec3 aCol;
  varying vec3 vCol;
  varying float vDepth;
  varying float vFade;
  void main() {
    vec3 pos = travel(progress());
    vec3 d = uAttract - pos;
    pos += d * exp(-dot(d, d) / 0.4) * uAttractK;
    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    vDepth = clamp((mv.z + 8.6) / 3.2, 0.0, 1.0);
    vFade = gFade * smoothstep(0.4, 2.2, -mv.z);
    vCol = aCol;
    gl_Position = projectionMatrix * mv;
  }`;
const edgeFrag = /* glsl */ `
  uniform float uEdge;
  uniform float uLight;
  varying vec3 vCol;
  varying float vDepth;
  varying float vFade;
  void main() {
    vec3 c = mix(vCol, vCol * 0.45, uLight);
    gl_FragColor = vec4(c, (0.05 + 0.3 * vDepth * vDepth) * uEdge * vFade);
  }`;

const pulseVert = /* glsl */ `
  attribute float aLife;
  uniform float uPR;
  varying float vLife;
  void main() {
    vLife = aLife;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = 11.0 * uPR * (9.0 / -mv.z) * step(0.001, aLife);
  }`;
const pulseFrag = /* glsl */ `
  uniform vec3 uColor;
  uniform float uLight;
  varying float vLife;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float core = smoothstep(0.16, 0.0, d);
    float glow = pow(smoothstep(0.5, 0.0, d), 2.0) * 0.7;
    vec3 c = mix(mix(uColor, vec3(1.0), core * 0.7), uColor * 0.5, uLight);
    gl_FragColor = vec4(c, (core + glow) * vLife);
  }`;

// A soft nebula with a bright core behind the network: the formation's colour, gathered at its centre. One quad.
const glowVert = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;
const glowFrag = /* glsl */ `
  uniform vec3 uColor;
  uniform float uAlpha;
  uniform float uLight;
  varying vec2 vUv;
  void main() {
    float d = length(vUv - 0.5) * 2.0;
    float halo = pow(max(0.0, 1.0 - d), 2.2);
    float core = pow(max(0.0, 1.0 - d * 3.4), 2.4);
    vec3 c = mix(mix(uColor, vec3(1.0), core * 0.5), uColor * 0.6, uLight);
    gl_FragColor = vec4(c, (halo * 0.42 + core * 0.5) * uAlpha * mix(1.0, 0.35, uLight));
  }`;

function Field({ control, quality, light }: { control: FieldControl; quality: Quality; light: boolean }) {
  const camera = useThree((st) => st.camera);
  const canvas = useThree((st) => st.gl.domElement);
  const invalidate = useThree((st) => st.invalidate);
  const group = useRef<THREE.Group>(null);
  const glow = useRef<THREE.Mesh>(null);
  const forms = useMemo(() => buildFormations(quality.n, quality.m), [quality]);
  const maxEdges = useMemo(() => Math.max(...Object.values(forms).map((f) => f.edges.length / 2)), [forms]);

  const g = useMemo(() => {
    const { n } = quality;
    const sph = forms.sphere;
    const r = rng(97);
    const seed = Float32Array.from({ length: n }, () => r());
    const sizeA = new Float32Array(n);
    for (let i = 0; i < n; i++) sizeA[i] = i < quality.m ? 1 : 0.55;
    const attr = (src: Float32Array, k: number) => new THREE.BufferAttribute(src.slice(), k);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", attr(sph.pos, 3));
    geo.setAttribute("aFrom", attr(sph.pos, 3));
    geo.setAttribute("aTo", attr(sph.pos, 3));
    geo.setAttribute("aColFrom", attr(sph.col, 3));
    geo.setAttribute("aColTo", attr(sph.col, 3));
    geo.setAttribute("aFlowFrom", attr(sph.flow, 3));
    geo.setAttribute("aFlowTo", attr(sph.flow, 3));
    geo.setAttribute("aOrbitFrom", attr(sph.orbit, 4));
    geo.setAttribute("aOrbitTo", attr(sph.orbit, 4));
    geo.setAttribute("aAxisFrom", attr(sph.axis, 4));
    geo.setAttribute("aAxisTo", attr(sph.axis, 4));
    geo.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
    geo.setAttribute("aSize", new THREE.BufferAttribute(sizeA, 1));
    const edgeGeo = () => {
      const eg = new THREE.BufferGeometry();
      const v = maxEdges * 2;
      eg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(v * 3), 3));
      eg.setAttribute("aFrom", new THREE.BufferAttribute(new Float32Array(v * 3), 3));
      eg.setAttribute("aTo", new THREE.BufferAttribute(new Float32Array(v * 3), 3));
      eg.setAttribute("aCol", new THREE.BufferAttribute(new Float32Array(v * 3), 3));
      eg.setAttribute("aSeed", new THREE.BufferAttribute(new Float32Array(v), 1));
      eg.setDrawRange(0, 0);
      return eg;
    };
    const P = quality.pulses;
    const pulseGeo = new THREE.BufferGeometry();
    pulseGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(P * 3), 3));
    pulseGeo.setAttribute("aLife", new THREE.BufferAttribute(new Float32Array(P), 1));
    return { geo, edgeIn: edgeGeo(), edgeOut: edgeGeo(), pulseGeo, seed, pulses: Array.from({ length: P }, () => ({ e: -1, t: 0, dir: 1, speed: 1 })) };
  }, [forms, quality, maxEdges]);

  const u = useMemo(() => {
    const shared = { uMix: { value: 1 }, uTime: { value: 0 }, uAttract: { value: new THREE.Vector3() }, uAttractK: { value: 0 }, uDive: { value: 0 }, uLight: { value: 0 } };
    return {
      points: { ...shared, uPR: { value: 1 }, uSize: { value: 3.45 }, uTint: { value: new THREE.Color("#46e3ff") }, uTintAmt: { value: 0 }, uHot: { value: 0 }, uAlpha: { value: 1 } },
      edgeIn: { ...shared, uEdge: { value: 1 } },
      edgeOut: { ...shared, uEdge: { value: 0 } },
      pulse: { uPR: { value: 1 }, uColor: { value: new THREE.Color("#e6eeff") }, uLight: { value: 0 } },
      glow: { uColor: { value: new THREE.Color("#46e3ff") }, uAlpha: { value: 0 }, uLight: { value: 0 } },
    };
  }, []);

  const mats = useRef<(THREE.ShaderMaterial | null)[]>([]);
  const reg = (i: number) => (m: THREE.ShaderMaterial | null) => {
    mats.current[i] = m;
  };
  const setAll = (name: string, val: number) => {
    for (const m of mats.current) if (m?.uniforms[name]) m.uniforms[name].value = val;
  };

  const st = useRef({ current: "sphere" as FormationId, x: 1, v: 0, t0: 0, utime: 0, dive: 0, tint: 0, hot: 0, attractK: 0, rx: 0.28, ry: 0, cx: 0, cy: 0, ppu: 0, placed: false, alpha: 1, sec: 0, kick: 0, labels: 0 });
  const tmp = useMemo(
    () => ({ v: new THREE.Vector3(), ray: new THREE.Raycaster(), ndc: new THREE.Vector2(), plane: new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), hit: new THREE.Vector3(), color: new THREE.Color(), base: new THREE.Color("#46e3ff"), white: new THREE.Color(1, 1, 1), glow: new THREE.Color(), sphereGlow: new THREE.Color("#5a8cff") }),
    [],
  );

  /** Re-target every particle: what is on screen becomes "from", the next formation "to". */
  const retarget = (next: FormationId) => {
    const s = st.current;
    const n = quality.n;
    const A = g.geo.attributes;
    const x = Math.min(1, Math.max(0, s.x));
    const t = s.utime;
    const KEYS = ["aFrom", "aTo", "aColFrom", "aColTo", "aFlowFrom", "aFlowTo", "aOrbitFrom", "aOrbitTo", "aAxisFrom", "aAxisTo"];
    const [pf, pt, cf, ct, ff, ft, of, ot, af, at] = KEYS.map((k) => A[k].array as Float32Array);
    const a = [0, 0, 0];
    const b = [0, 0, 0];
    for (let i = 0; i < n; i++) {
      const p = smooth(g.seed[i] * STAGGER, g.seed[i] * STAGGER + SPAN, x);
      if (p <= 0.0005) continue; // not left yet: "from" already is what is on screen
      const i3 = i * 3;
      const i4 = i * 4;
      if (p >= 0.9995) {
        // Arrived: the formation (orbit included) becomes the starting state.
        pf.set(pt.subarray(i3, i3 + 3), i3);
        cf.set(ct.subarray(i3, i3 + 3), i3);
        ff.set(ft.subarray(i3, i3 + 3), i3);
        of.set(ot.subarray(i4, i4 + 4), i4);
        af.set(at.subarray(i4, i4 + 4), i4);
        continue;
      }
      // Interrupted mid-flight: bake exactly what is on screen (both orbits, and the swirl or the dive) into a still
      // start.
      orbitPoint(pf, of, af, i, t, a);
      orbitPoint(pt, ot, at, i, t, b);
      const sd = g.seed[i];
      const jx = Math.sin(sd * 91 + t * 0.7);
      const jy = Math.cos(sd * 53 + t * 0.6);
      const jz = Math.sin(sd * 27 - t * 0.5);
      if (s.dive === 0) {
        const fly = Math.sin(p * Math.PI) * 0.32;
        pf[i3] = a[0] + (b[0] - a[0]) * p + jx * fly;
        pf[i3 + 1] = a[1] + (b[1] - a[1]) * p + jy * fly;
        pf[i3 + 2] = a[2] + (b[2] - a[2]) * p + jz * fly;
      } else {
        const [k, second, q] = divePath(p, s.dive);
        const src = second ? b : a;
        const j = DIVE_JITTER * (second ? 1 - q : q) * k;
        pf[i3] = src[0] * k + jx * j;
        pf[i3 + 1] = src[1] * k + jy * j;
        pf[i3 + 2] = src[2] * k + jz * j;
      }
      for (let c = 0; c < 3; c++) {
        cf[i3 + c] += (ct[i3 + c] - cf[i3 + c]) * p;
        ff[i3 + c] += (ft[i3 + c] - ff[i3 + c]) * p;
      }
      const wave = af[i4 + 3] + (at[i4 + 3] - af[i4 + 3]) * p;
      of.fill(0, i4, i4 + 4);
      af.fill(0, i4, i4 + 3);
      af[i4 + 3] = wave;
    }
    const F = forms[next];
    pt.set(F.pos);
    ct.set(F.col);
    ft.set(F.flow);
    ot.set(F.orbit);
    at.set(F.axis);
    for (const key of KEYS) A[key].needsUpdate = true;
    // Labels for the new formation's named points (placed every frame; they fade in as it arrives).
    const host = control.labelHost;
    if (host) {
      host.replaceChildren(
        ...F.anchors.map((an) => {
          const el = document.createElement("span");
          el.className = "xp-anchor";
          el.textContent = an.label;
          return el;
        }),
      );
    }
    s.labels = 0;
    // Connections: the old set fades out and the new set forms, both riding the same particle paths.
    const fill = (geo: THREE.BufferGeometry, edges: Uint32Array) => {
      const from = A.aFrom.array as Float32Array;
      const to = A.aTo.array as Float32Array;
      const col = F.col;
      const ef = geo.attributes.aFrom.array as Float32Array;
      const et = geo.attributes.aTo.array as Float32Array;
      const ec = geo.attributes.aCol.array as Float32Array;
      const es = geo.attributes.aSeed.array as Float32Array;
      for (let e = 0; e < edges.length; e++) {
        const i = edges[e];
        ef.set(from.subarray(i * 3, i * 3 + 3), e * 3);
        et.set(to.subarray(i * 3, i * 3 + 3), e * 3);
        ec.set(col.subarray(i * 3, i * 3 + 3), e * 3);
        es[e] = g.seed[i];
      }
      for (const key of ["aFrom", "aTo", "aCol", "aSeed"]) geo.attributes[key].needsUpdate = true;
      geo.setDrawRange(0, edges.length);
    };
    fill(g.edgeOut, forms[s.current].edges);
    fill(g.edgeIn, F.edges);
    for (const p of g.pulses) p.e = -1;
    s.current = next;
    s.x = control.reduce ? 1 : 0;
    s.v = 0;
    s.dive = control.reduce ? 0 : control.dive;
    control.dive = 0;
    invalidate();
  };

  useEffect(() => {
    control.wake = invalidate;
    return () => {
      control.wake = undefined;
    };
  }, [control, invalidate]);

  useEffect(() => {
    // First fill of the connections (sphere → sphere).
    retarget(control.target);
    st.current.x = 1;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [g]);

  useFrame((_, dtRaw) => {
    const s = st.current;
    const grp = group.current;
    if (!grp) return;
    const dt = Math.min(dtRaw, 1 / 30);
    const now = performance.now() / 1000;
    if (!s.t0) s.t0 = now;
    const t = now - s.t0;
    if (control.target !== s.current) retarget(control.target);

    // Spring toward the target formation (slightly under-damped, so the arrival settles organically).
    const K = 9;
    const C = 2 * Math.sqrt(K) * 0.82;
    if (control.reduce) s.x = 1;
    else {
      s.v += (K * (1 - s.x) - C * s.v) * dt;
      s.x += s.v * dt;
    }
    const morphing = Math.abs(1 - s.x) > 0.002 || Math.abs(s.v) > 0.002;
    // Mid-dive the connections stretch through the camera; no pulses run on them until the formation has landed.
    const diving = s.dive !== 0 && s.x < 0.9;

    // Reduced motion renders on demand: every eased value lands at once.
    const snap = control.reduce;
    const ease = (rate: number) => (snap ? 1 : Math.min(1, dt * rate));

    // Hover: tint toward the company's accent (only on the sphere), heat up the connections.
    const hovering = control.hover !== null;
    s.tint += ((hovering && s.current === "sphere" ? 0.55 : 0) - s.tint) * ease(4);
    s.hot += ((hovering ? 1 : 0) - s.hot) * ease(4);
    if (control.hover) tmp.color.set(ACCENT[control.hover]);
    control.pulse = Math.max(0, control.pulse - dt * 0.9);
    const attractTarget = control.point && !snap ? (hovering ? 0.16 : 0) + control.pulse * 0.45 : 0;
    s.attractK += (attractTarget - s.attractK) * ease(5);

    // Placement, in page pixels: the space between the cards; beside the open case study (or dimmed behind it on
    // narrow screens). Because the state is in page pixels, the canvas can switch between its in-section box and the
    // full viewport without the formation jumping.
    const r = canvas.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return;
    const left = r.left + window.scrollX;
    const top = r.top + window.scrollY;
    const wpp = (2 * HALF_H) / r.height; // world units per CSS pixel at z = 0
    const view = VIEW[s.current];
    const fr = (control.immersive ? control.frameOpen : control.frame) ?? { x: left + 16, y: top + 16, w: r.width - 32, h: r.height - 32 };
    const [ex, ey] = forms[s.current].ext;
    // A sphere's outline is its radius from any side; other shapes tilt toward the camera, and keep a margin for
    // the sway, the streams and perspective.
    const sph = s.current === "sphere";
    const eyP = sph ? ex : ey * Math.cos(view.rx) + ex * Math.sin(view.rx);
    const ppuT = Math.max(20, Math.min(fr.w / 2 / ex, fr.h / 2 / eyP, MAX_PPU) * (sph ? 1 : 0.9));
    const tx = fr.x + fr.w / 2;
    const ty = fr.y + fr.h / 2;
    if (!s.placed) Object.assign(s, { cx: tx, cy: ty, ppu: ppuT, placed: true });
    if (control.from) {
      Object.assign(s, { cx: control.from.x, cy: control.from.y, ppu: Math.max(20, control.from.r / forms.sphere.ext[0]) });
      control.from = null;
    }
    s.cx += (tx - s.cx) * ease(2.6);
    s.cy += (ty - s.cy) * ease(2.6);
    s.ppu += (ppuT - s.ppu) * ease(2.6);
    s.alpha += ((control.immersive && fr.dim ? 0.42 : 1) - s.alpha) * ease(3);

    // Orientation: the sphere spins; a company formation sways around its best view. A new case-study section in
    // view turns it a little and sends a burst of pulses through it.
    const sec = control.immersive ? control.section : 0;
    if (sec !== s.sec) {
      s.sec = sec;
      s.kick = 1;
    }
    s.kick = Math.max(0, s.kick - dt * 0.8);
    let pnx = 0;
    let pny = 0;
    if (control.point) {
      pnx = ((control.point.x - left) / r.width) * 2 - 1;
      pny = -(((control.point.y - top) / r.height) * 2 - 1);
    }
    const px = hovering ? pnx : 0;
    const py = hovering ? pny : 0;
    if (view.spin) {
      if (!snap) s.ry += dt * view.spin;
    } else {
      const goal = (snap ? 0 : view.sway * Math.sin(t * 0.13)) + (sec ? 0.22 * Math.sin(sec * 1.7) : 0);
      const turn = Math.round((s.ry - goal) / (Math.PI * 2)) * Math.PI * 2;
      s.ry += (goal + turn - s.ry) * ease(1.1);
    }
    s.rx += (view.rx + (sec ? 0.05 * Math.sin(sec * 1.3) : 0) - py * 0.15 - s.rx) * ease(2);
    grp.position.set((s.cx - left - r.width / 2) * wpp, -(s.cy - top - r.height / 2) * wpp, 0);
    grp.scale.setScalar(s.ppu * wpp);
    grp.rotation.set(s.rx, s.ry + px * 0.2, 0);
    grp.updateMatrixWorld();

    // Attraction point: the card centre projected onto the formation's plane, in the group's own space.
    if (control.point) {
      tmp.ray.setFromCamera(tmp.ndc.set(pnx, pny), camera);
      if (tmp.ray.ray.intersectPlane(tmp.plane, tmp.hit)) {
        grp.worldToLocal(tmp.hit);
        tmp.hit.clampLength(0, 1.6);
      }
    }

    if (!snap) s.utime = t;
    for (const m of mats.current) {
      if (!m) continue;
      const un = m.uniforms;
      if (un.uMix) un.uMix.value = s.x;
      if (un.uTime && !snap) un.uTime.value = t;
      if (un.uAttract && control.point) (un.uAttract.value as THREE.Vector3).copy(tmp.hit);
      if (un.uAttractK) un.uAttractK.value = s.attractK;
      if (un.uDive) un.uDive.value = s.dive;
      if (un.uLight) un.uLight.value = light ? 1 : 0;
    }
    const pm = mats.current[0];
    if (pm) {
      (pm.uniforms.uTint.value as THREE.Color).copy(hovering ? tmp.color : tmp.base);
      pm.uniforms.uTintAmt.value = s.tint;
      pm.uniforms.uHot.value = s.hot;
      pm.uniforms.uAlpha.value = s.alpha;
    }
    const x = Math.min(1, Math.max(0, s.x));
    // The nebula sits where the formation is (facing the camera, not turning with it), sized to it; a dive flares it.
    const gm = mats.current[4];
    if (glow.current && gm) {
      const [gx, gy] = forms[s.current].ext;
      const size = s.ppu * wpp * Math.max(gx, gy) * 3.1;
      glow.current.position.set(grp.position.x, grp.position.y, -0.02);
      glow.current.scale.set(size, size, 1);
      if (s.current === "sphere") tmp.glow.copy(hovering ? tmp.color : tmp.sphereGlow);
      else tmp.glow.set(ACCENT[s.current]);
      (gm.uniforms.uColor.value as THREE.Color).lerp(tmp.glow, ease(2.5));
      const flare = s.dive !== 0 ? 0.7 * Math.sin(Math.PI * x) : 0;
      gm.uniforms.uAlpha.value = ((s.current === "sphere" ? 0.62 : 0.42) + 0.12 * s.hot + flare) * s.alpha;
    }
    if (mats.current[1]) mats.current[1].uniforms.uEdge.value = ((s.current === "sphere" ? 1.2 : 0.72) + 0.6 * s.hot) * x * x * s.alpha;
    // Old connections fade as the new ones form; on a dive they flare first, stretched into streaks past the camera.
    const streak = s.dive !== 0 ? 0.5 * Math.sin(Math.PI * x) * (1 - x) : 0;
    if (mats.current[2]) mats.current[2].uniforms.uEdge.value = (0.55 * (1 - x) * (1 - x) + streak) * s.alpha;
    // Pulses take the company's accent inside a formation, the hovered card's on the sphere.
    if (mats.current[3]) {
      const pc = mats.current[3].uniforms.uColor.value as THREE.Color;
      if (s.current !== "sphere") pc.set(ACCENT[s.current]);
      else pc.copy(hovering ? tmp.color : tmp.base);
      pc.lerp(tmp.white, 0.25);
    }

    // Energy pulses along the formation's connections: steady when idle, busier on hover and through a morph.
    const edges = forms[s.current].edges;
    const E = edges.length / 2;
    const to = g.geo.attributes.aTo.array as Float32Array;
    const from = g.geo.attributes.aFrom.array as Float32Array;
    const rate = snap ? 0 : 3 + s.hot * 14 + s.kick * 18 + (morphing ? 26 * Math.sin(Math.PI * x) : 0);
    if (E > 0 && !diving && Math.random() < dt * rate) {
      const slot = g.pulses.find((p) => p.e < 0);
      const routes = forms[s.current].routes;
      const e = routes.length && Math.random() < 0.7 ? routes[Math.floor(Math.random() * routes.length)] : Math.floor(Math.random() * E);
      if (slot) Object.assign(slot, { e, t: 0, dir: Math.random() < 0.5 ? 1 : -1, speed: 0.8 + Math.random() * 0.9 });
    }
    const pp = g.pulseGeo.attributes.position.array as Float32Array;
    const pl = g.pulseGeo.attributes.aLife.array as Float32Array;
    g.pulses.forEach((p, k) => {
      if (p.e < 0) {
        pl[k] = 0;
        return;
      }
      p.t += dt * 1.4 * p.speed;
      if (p.t >= 1) {
        p.e = -1;
        pl[k] = 0;
        return;
      }
      const a = edges[p.e * 2 + (p.dir > 0 ? 0 : 1)];
      const b = edges[p.e * 2 + (p.dir > 0 ? 1 : 0)];
      for (let c = 0; c < 3; c++) {
        const pa = from[a * 3 + c] + (to[a * 3 + c] - from[a * 3 + c]) * x;
        const pb = from[b * 3 + c] + (to[b * 3 + c] - from[b * 3 + c]) * x;
        pp[k * 3 + c] = pa + (pb - pa) * p.t;
      }
      pl[k] = Math.sin(p.t * Math.PI) * s.alpha;
    });
    g.pulseGeo.attributes.position.needsUpdate = true;
    g.pulseGeo.attributes.aLife.needsUpdate = true;

    // Labels for the formation's named points follow them on screen while a case study is open beside it.
    const host = control.labelHost;
    const anchors = forms[s.current].anchors;
    if (host && anchors.length) {
      const show = control.immersive && !fr.dim && r.width >= 600 && x > 0.85 ? 1 : 0;
      s.labels += (show - s.labels) * ease(3);
      const kids = host.children;
      for (let k = 0; k < anchors.length && k < kids.length; k++) {
        const el = kids[k] as HTMLElement;
        const [ax, ay, az] = anchors[k].p;
        tmp.v.set(ax, ay, az).applyMatrix4(grp.matrixWorld).project(camera);
        el.style.transform = `translate3d(${(((tmp.v.x + 1) / 2) * r.width).toFixed(1)}px, ${(((1 - tmp.v.y) / 2) * r.height).toFixed(1)}px, 0) translate(-50%, -50%)`;
        el.style.opacity = (s.labels * s.alpha).toFixed(3);
      }
    }
  });

  const blending = light ? THREE.NormalBlending : THREE.AdditiveBlending;
  return (
    <>
    <mesh ref={glow} renderOrder={-1} frustumCulled={false}>
      <planeGeometry args={[1, 1]} />
      <shaderMaterial key={`g${light}`} ref={reg(4)} vertexShader={glowVert} fragmentShader={glowFrag} uniforms={u.glow} transparent depthWrite={false} depthTest={false} blending={blending} />
    </mesh>
    <group ref={group}>
      <lineSegments geometry={g.edgeOut} frustumCulled={false}>
        <shaderMaterial key={`o${light}`} ref={reg(2)} vertexShader={edgeVert} fragmentShader={edgeFrag} uniforms={u.edgeOut} transparent depthWrite={false} blending={blending} />
      </lineSegments>
      <lineSegments geometry={g.edgeIn} frustumCulled={false}>
        <shaderMaterial key={`i${light}`} ref={reg(1)} vertexShader={edgeVert} fragmentShader={edgeFrag} uniforms={u.edgeIn} transparent depthWrite={false} blending={blending} />
      </lineSegments>
      <points geometry={g.geo} frustumCulled={false}>
        <shaderMaterial key={`p${light}`} ref={reg(0)} vertexShader={pointVert} fragmentShader={pointFrag} uniforms={u.points} transparent depthWrite={false} blending={blending} />
      </points>
      <points geometry={g.pulseGeo} frustumCulled={false}>
        <shaderMaterial key={`u${light}`} ref={reg(3)} vertexShader={pulseVert} fragmentShader={pulseFrag} uniforms={u.pulse} transparent depthWrite={false} blending={blending} />
      </points>
      <PixelRatio set={(v) => setAll("uPR", v)} />
    </group>
    </>
  );
}

/** Keeps the point-size pixel ratio in step with the renderer's (it drops to 1 if frames run long). */
function PixelRatio({ set }: { set: (v: number) => void }) {
  const { gl, setDpr } = useThree();
  const st = useRef({ frames: 0, slow: 0, lowered: false });
  useFrame((_, dt) => {
    set(gl.getPixelRatio());
    const s = st.current;
    if (s.lowered) return;
    s.frames++;
    if (dt > 1 / 40) s.slow++;
    if (s.frames > 150) {
      if (s.slow > 90) {
        setDpr(1);
        s.lowered = true;
      }
      s.frames = 0;
      s.slow = 0;
    }
  });
  return null;
}

export default function ExperienceField({ control, quality, active, light, onReady }: { control: FieldControl; quality: Quality; active: boolean; light: boolean; onReady?: () => void }) {
  return (
    <Canvas
      dpr={[1, quality.dpr]}
      camera={{ fov: 35, near: 0.1, far: 100, position: [0, 0, 7] }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      frameloop={active ? (control.reduce ? "demand" : "always") : "never"}
      onCreated={() => onReady?.()}
      aria-hidden
    >
      <Field control={control} quality={quality} light={light} />
    </Canvas>
  );
}
