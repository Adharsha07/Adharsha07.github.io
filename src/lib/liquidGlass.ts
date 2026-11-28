/*!
 * Liquid Glass — refraction layer (framework-agnostic port).
 *
 * The refraction field is a port of the fragment shader in liquid-glass-js
 * (https://github.com/dashersw/liquid-glass-js) — Copyright (c) 2025 Armagan
 * Amcalar, MIT. Permission is hereby granted, free of charge, to any person
 * obtaining a copy of that software to deal in it without restriction,
 * provided this notice travels with it; it is provided "as is", without
 * warranty of any kind. Keep this header on any copy or port.
 *
 * Transcribed from the installed liquid-glass skill (assets/liquid-glass.directive.ts,
 * references/refraction.md). Added here: chromatic dispersion — the backdrop is displaced three times at slightly
 * different strengths and recombined per colour channel, so the rim splits light the way real glass does.
 */

export type GlassConfig = {
  edgeIntensity: number;
  rimIntensity: number;
  baseIntensity: number;
  edgeDistance: number;
  rimDistance: number;
  baseDistance: number;
  cornerBoost: number;
  rippleEffect: number;
  blurRadius: number;
  warp: boolean;
  /** Relative spread of the red/blue displacement around green (0 = no dispersion). */
  dispersion: number;
};

const PRESET: GlassConfig = {
  edgeIntensity: 0.015,
  rimIntensity: 0.028,
  baseIntensity: 0.05,
  edgeDistance: 0.5,
  rimDistance: 1.7,
  baseDistance: 0.2,
  cornerBoost: 0.06,
  rippleEffect: 0.26,
  blurRadius: 2,
  warp: false,
  dispersion: 0.08,
};

const SUPERSAMPLE = 2;
const MAX_MAP_EDGE = 1400;
const BLUR_STD_PER_RADIUS = 0.35;
const SVG = "http://www.w3.org/2000/svg";

type Entry = { id: string; node: SVGFilterElement; refs: number };
const filters = new Map<string, Entry>();
let defs: SVGSVGElement | null = null;
let nextId = 0;

/** SVG-referenced backdrop filters render in Chromium only; Safari parses them and paints nothing. */
export function refractionSupported(): boolean {
  if (typeof navigator === "undefined") return false;
  const brands = (navigator as Navigator & { userAgentData?: { brands: { brand: string }[] } }).userAgentData?.brands;
  if (brands) return brands.some((b) => /Chromium|Google Chrome|Microsoft Edge/i.test(b.brand));
  return /Chrome\//.test(navigator.userAgent);
}

function ensureDefs() {
  if (!defs || !defs.isConnected) {
    const svg = document.createElementNS(SVG, "svg");
    svg.setAttribute("width", "0");
    svg.setAttribute("height", "0");
    svg.setAttribute("aria-hidden", "true");
    svg.style.position = "fixed";
    svg.appendChild(document.createElementNS(SVG, "defs"));
    document.body.appendChild(svg);
    defs = svg;
  }
  return defs;
}

const clampByte = (v: number) => Math.max(0, Math.min(255, Math.round(v)));

function resolveRadius(computed: string, w: number, h: number) {
  const v = parseFloat(computed) || 0;
  return computed.trim().endsWith("%") ? (v / 100) * Math.min(w, h) : v;
}

function buildMap(w: number, h: number, radius: number, pageW: number, pageH: number, cfg: GlassConfig) {
  const ss = Math.max(0.25, Math.min(SUPERSAMPLE, MAX_MAP_EDGE / Math.max(w, h)));
  const bw = Math.max(1, Math.round(w * ss));
  const bh = Math.max(1, Math.round(h * ss));
  const r = radius * ss;
  const minDim = Math.min(w, h);
  const dx = new Float32Array(bw * bh);
  const dy = new Float32Array(bw * bh);
  let maxAbs = 0;
  for (let py = 0; py < bh; py++) {
    for (let px = 0; px < bw; px++) {
      const cx = (px + 0.5) / bw;
      const cy = (py + 0.5) / bh;
      const tx = Math.abs(px + 0.5 - bw / 2) - (bw / 2 - r);
      const ty = Math.abs(py + 0.5 - bh / 2) - (bh / 2 - r);
      const distPx = Math.max(-(Math.hypot(Math.max(tx, 0), Math.max(ty, 0)) + Math.min(Math.max(tx, ty), 0) - r), 0) / ss;
      const edgeFall = Math.exp(-distPx * cfg.edgeDistance);
      const rimFall = Math.exp(-distPx * cfg.rimDistance);
      const baseFall = 1 - Math.exp(-distPx * cfg.baseDistance);
      const total = (cfg.warp ? baseFall * cfg.baseIntensity : 0) + edgeFall * cfg.edgeIntensity + rimFall * cfg.rimIntensity;
      let nx = cx - 0.5;
      let ny = cy - 0.5;
      const len = Math.hypot(nx, ny);
      if (len > 0) {
        nx /= len;
        ny /= len;
      }
      const corner = Math.exp(-Math.max(Math.min(cx, 1 - cx), Math.min(cy, 1 - cy)) * minDim * 0.3) * cfg.cornerBoost;
      const ripple = Math.sin((distPx / minDim) * 25) * cfg.rippleEffect * rimFall;
      const fx = (nx * (total + corner) - ny * ripple) * pageW;
      const fy = (ny * (total + corner) + nx * ripple) * pageH;
      const i = py * bw + px;
      dx[i] = fx;
      dy[i] = fy;
      maxAbs = Math.max(maxAbs, Math.abs(fx), Math.abs(fy));
    }
  }
  const scale = Math.max(maxAbs * 2, 1e-4);
  const bias = scale * (128 / 255 - 0.5); // feDisplacementMap's 128 is not zero; pre-subtract the decode bias
  const canvas = document.createElement("canvas");
  canvas.width = bw;
  canvas.height = bh;
  const ctx = canvas.getContext("2d")!;
  const img = ctx.createImageData(bw, bh);
  for (let i = 0; i < bw * bh; i++) {
    img.data[i * 4] = clampByte(255 * (0.5 + (dx[i] - bias) / scale));
    img.data[i * 4 + 1] = clampByte(255 * (0.5 + (dy[i] - bias) / scale));
    img.data[i * 4 + 2] = 128;
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return { url: canvas.toDataURL("image/png"), scale };
}

function el<K extends string>(name: K, attrs: Record<string, string>) {
  const n = document.createElementNS(SVG, name);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  return n;
}

function acquire(key: string, w: number, h: number, radius: number, pageW: number, pageH: number, cfg: GlassConfig): Entry {
  const cached = filters.get(key);
  if (cached && cached.node.isConnected) {
    cached.refs++;
    return cached;
  }
  if (cached) filters.delete(key);
  const { url, scale } = buildMap(w, h, radius, pageW, pageH, cfg);
  const id = `lg-${nextId++}`;
  const spread = 1 + cfg.dispersion;
  const margin = (scale * spread) / 2 + 3 * cfg.blurRadius * BLUR_STD_PER_RADIUS;
  const mx = (margin / w) * 100;
  const my = (margin / h) * 100;
  const filter = el("filter", {
    id,
    x: `${-mx}%`,
    y: `${-my}%`,
    width: `${100 + 2 * mx}%`,
    height: `${100 + 2 * my}%`,
    "color-interpolation-filters": "sRGB",
  }) as SVGFilterElement;
  filter.append(el("feImage", { href: url, x: "0", y: "0", width: String(w), height: String(h), preserveAspectRatio: "none", result: "map" }));
  if (cfg.dispersion === 0) {
    // No dispersion: one displacement and the blur, a third of the work. For large glass over a moving backdrop,
    // where the filter reruns every frame.
    filter.append(
      el("feDisplacementMap", { in: "SourceGraphic", in2: "map", scale: String(scale), xChannelSelector: "R", yChannelSelector: "G", result: "disp" }),
      el("feGaussianBlur", { in: "disp", stdDeviation: String(cfg.blurRadius * BLUR_STD_PER_RADIUS) }),
    );
    ensureDefs().querySelector("defs")!.appendChild(filter);
    const single = { id, node: filter, refs: 1 };
    filters.set(key, single);
    return single;
  }
  // Dispersion: red bends least, blue most; each pass keeps one colour channel (alpha stays 1).
  const channels: [string, number, string][] = [
    ["r", 1 - cfg.dispersion, "1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0"],
    ["g", 1, "0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0"],
    ["b", spread, "0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0"],
  ];
  for (const [c, k, matrix] of channels) {
    filter.append(
      el("feDisplacementMap", { in: "SourceGraphic", in2: "map", scale: String(scale * k), xChannelSelector: "R", yChannelSelector: "G", result: `d${c}` }),
      el("feColorMatrix", { in: `d${c}`, type: "matrix", values: matrix, result: `c${c}` }),
    );
  }
  // Screen-blending opaque single-channel images recombines them exactly: (R,0,0) + (0,G,0) + (0,0,B), alpha 1.
  filter.append(
    el("feBlend", { in: "cr", in2: "cg", mode: "screen", result: "rg" }),
    el("feBlend", { in: "rg", in2: "cb", mode: "screen", result: "disp" }),
    el("feGaussianBlur", { in: "disp", stdDeviation: String(cfg.blurRadius * BLUR_STD_PER_RADIUS) }),
  );
  ensureDefs().querySelector("defs")!.appendChild(filter);
  const entry = { id, node: filter, refs: 1 };
  filters.set(key, entry);
  return entry;
}

function release(key: string | null) {
  if (!key) return;
  const e = filters.get(key);
  if (e && --e.refs <= 0) {
    filters.delete(key);
    e.node.remove();
  }
}

/**
 * Attach refraction to an element (its CSS supplies tint, rim and the blur fallback). Rebuilds on element and
 * window resize, debounced so an expanding card or a window drag doesn't rebake a map every frame.
 * Returns a cleanup function. Does nothing outside Chromium.
 */
export function attachLiquidGlass(host: HTMLElement, overrides: Partial<GlassConfig> = {}): () => void {
  if (!refractionSupported()) return () => {};
  const cfg = { ...PRESET, ...overrides };
  let key: string | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const rebuild = () => {
    const w = Math.round(host.offsetWidth);
    const h = Math.round(host.offsetHeight);
    if (w < 2 || h < 2) return;
    const radius = Math.min(resolveRadius(getComputedStyle(host).borderTopLeftRadius, w, h), Math.min(w, h) / 2);
    const next = [w, h, radius, window.innerWidth, window.innerHeight, JSON.stringify(cfg)].join("|");
    if (next === key) return;
    const entry = acquire(next, w, h, radius, window.innerWidth, window.innerHeight, cfg);
    release(key);
    key = next;
    host.style.backdropFilter = `url(#${entry.id})`;
  };
  const schedule = () => {
    clearTimeout(timer);
    timer = setTimeout(() => requestAnimationFrame(rebuild), 160);
  };
  const ro = new ResizeObserver(schedule);
  ro.observe(host);
  window.addEventListener("resize", schedule, { passive: true });
  requestAnimationFrame(rebuild);
  return () => {
    ro.disconnect();
    window.removeEventListener("resize", schedule);
    clearTimeout(timer);
    release(key);
    key = null;
    host.style.backdropFilter = "";
  };
}
