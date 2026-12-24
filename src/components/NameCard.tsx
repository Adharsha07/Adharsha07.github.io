"use client";

import { useEffect, useRef, useState } from "react";

/**
 * The hero's name card: a liquid-glass panel holding the name and the role line, with a small network of neurons
 * inside it. On landing the sphere ignites first (CSS, globals.css), then neurons detach from it, fly into the card
 * and stay there behind the text: drifting, linked to their nearest neighbours, now and then passing a signal. The
 * flight is drawn on a viewport canvas that exists only for the arrival; the resident network on a canvas inside the
 * card. It draws only while the card is on screen, and one still frame under reduced motion.
 */

type Neuron = {
  u: number; // home, as a fraction of the card (so it stays inside when the card resizes)
  v: number;
  ax: number; // drift amplitude (px)
  ay: number;
  fx: number; // drift frequencies and phase
  fy: number;
  ph: number;
  r: number; // radius (px)
  tw: number; // twinkle speed
  flash: number; // brightness after a landing or a signal; decays
  sx: number; // where it leaves the sphere (viewport px)
  sy: number;
  bend: number; // arc of the flight
  launch: number; // seconds on the page clock (performance.now)
  land: number;
};
type Pulse = { e: number; t0: number; dur: number; dir: 1 | -1 };

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const MARGIN = 18;

function rgb(hex: string): [number, number, number] {
  const h = hex.trim().replace("#", "");
  const n = parseInt(h.length === 3 ? h.replace(/./g, (c) => c + c) : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export default function NameCard({ children }: { children: React.ReactNode }) {
  const card = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLCanvasElement>(null);
  const flight = useRef<HTMLCanvasElement>(null);
  const [flying, setFlying] = useState(true);

  useEffect(() => {
    const el = card.current;
    const cv = inner.current;
    const ctx = cv?.getContext("2d");
    if (!el || !cv || !ctx) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fine = window.matchMedia("(pointer: fine)").matches;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const clock = () => performance.now() / 1000;

    // Colours from the theme: neuron cores in paper (dark theme) or signal (light), glow and links in signal.
    let col = { core: [230, 238, 255], glow: [70, 227, 255], light: false };
    const readColours = () => {
      const s = getComputedStyle(document.documentElement);
      const light = document.documentElement.dataset.theme === "light";
      const signal = rgb(s.getPropertyValue("--signal") || "#46e3ff");
      const paper = rgb(s.getPropertyValue("--paper") || "#e6eeff");
      col = { core: light ? signal : paper, glow: signal, light };
    };
    readColours();
    const rgba = (c: number[], a: number) => `rgba(${c[0]},${c[1]},${c[2]},${a.toFixed(3)})`;

    // The network: homes spread evenly over the card (rejection sampling), each linked to its nearest neighbours.
    let W = 0;
    let H = 0;
    const size = () => {
      const r = el.getBoundingClientRect();
      W = r.width;
      H = r.height;
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
      // Offsets, not rects: the card and its text are still scaled or moving while they arrive.
      const lead = el.querySelector<HTMLElement>(".name-card-body .t-lead");
      const body = lead?.closest<HTMLElement>(".name-card-body");
      if (lead && body) el.style.setProperty("--quiet", `${body.offsetTop + lead.offsetTop}px`);
    };
    size();
    if (W < 60 || H < 60) {
      setFlying(false);
      return;
    }
    const count = Math.round(Math.min(44, Math.max(16, (W * H) / 8500)));
    const minD = Math.sqrt((W * H) / count) * 0.62;
    const homes: [number, number][] = [];
    for (let i = 0; i < count; i++) {
      let best: [number, number] = [MARGIN, MARGIN];
      for (let tries = 0; tries < 40; tries++) {
        const p: [number, number] = [MARGIN + Math.random() * (W - 2 * MARGIN), MARGIN + Math.random() * (H - 2 * MARGIN)];
        best = p;
        if (homes.every(([x, y]) => Math.hypot(x - p[0], y - p[1]) > minD)) break;
      }
      homes.push(best);
    }
    const linkMax = minD * 2.3;
    const edges: [number, number][] = [];
    homes.forEach(([x, y], i) => {
      homes
        .map(([x2, y2], j) => ({ j, d: Math.hypot(x2 - x, y2 - y) }))
        .filter((o) => o.j !== i && o.d < linkMax)
        .sort((a, b) => a.d - b.d)
        .slice(0, 3)
        .forEach(({ j }) => {
          if (!edges.some(([a, b]) => (a === i && b === j) || (a === j && b === i))) edges.push([i, j]);
        });
    });

    // The arrival: from a point inside the sphere to the neuron's home, nearest first. Skipped when the card is not
    // on screen at load (a deep link), when the sphere is not there, or when the page took too long to come alive.
    const now0 = clock();
    const cr = el.getBoundingClientRect();
    const sphere = document.querySelector(".lattice-layer .sphere-fallback")?.getBoundingClientRect();
    const onScreen = cr.bottom > 0 && cr.top < window.innerHeight;
    const fly = !reduce && onScreen && !!sphere && sphere.width > 0 && now0 < 2.6;
    const start = Math.max(now0, 0.62);
    const scx = sphere ? sphere.left + sphere.width / 2 : 0;
    const scy = sphere ? sphere.top + sphere.height / 2 : 0;
    const sr = sphere ? sphere.width * 0.34 : 0;
    const order = homes.map(([x, y], i) => ({ i, d: Math.hypot(cr.left + x - scx, cr.top + y - scy) })).sort((a, b) => a.d - b.d);
    const rank = new Map(order.map((o, k) => [o.i, k]));
    const neurons: Neuron[] = homes.map(([x, y], i) => {
      const a = Math.random() * Math.PI * 2;
      const rr = Math.sqrt(Math.random()) * sr;
      const launch = fly ? start + (rank.get(i)! / count) * 0.62 + Math.random() * 0.16 : now0 + (rank.get(i)! / count) * 0.5;
      return {
        u: x / W,
        v: y / H,
        ax: 4 + Math.random() * 9,
        ay: 4 + Math.random() * 9,
        fx: 0.18 + Math.random() * 0.3,
        fy: 0.16 + Math.random() * 0.3,
        ph: Math.random() * Math.PI * 2,
        r: i % 5 === 0 ? 2.1 : 1.15 + Math.random() * 0.75,
        tw: 0.6 + Math.random() * 1.2,
        flash: 0,
        sx: scx + Math.cos(a) * rr,
        sy: scy + Math.sin(a) * rr,
        bend: (Math.random() - 0.5) * 0.55,
        launch,
        land: launch + (fly ? 0.72 + Math.random() * 0.34 : 0.4),
      };
    });
    const allLanded = Math.max(...neurons.map((n) => n.land));
    if (!fly) setFlying(false);

    const pos = (n: Neuron, t: number): [number, number] => [n.u * W + Math.sin(t * n.fx + n.ph) * n.ax, n.v * H + Math.cos(t * n.fy + n.ph * 1.3) * n.ay];
    const pulses: Pulse[] = [];
    const pointer = { x: 0, y: 0, on: false };
    let last = now0;

    const drawCard = (t: number, dt: number) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(0, 0, W, H, 28);
      ctx.clip();
      const vis = neurons.map((n) => (reduce ? 1 : clamp01((t - n.land) / 0.35)));
      const P = neurons.map((n) => (reduce ? [n.u * W, n.v * H] : pos(n, t)) as [number, number]);
      // Links, fainter with length; they appear once both ends have landed.
      ctx.lineWidth = 1;
      for (const [a, b] of edges) {
        const k = Math.min(vis[a], vis[b]);
        if (k <= 0) continue;
        const d = Math.hypot(P[a][0] - P[b][0], P[a][1] - P[b][1]);
        const al = k * Math.pow(clamp01(1 - d / (linkMax * 1.15)), 1.2) * (col.light ? 0.34 : 0.28);
        if (al < 0.01) continue;
        ctx.strokeStyle = rgba(col.glow, al);
        ctx.beginPath();
        ctx.moveTo(P[a][0], P[a][1]);
        ctx.lineTo(P[b][0], P[b][1]);
        ctx.stroke();
      }
      // Signals along the links, once the network has formed.
      if (!reduce && t > allLanded && pulses.length < 3 && Math.random() < dt * 1.3 && edges.length) {
        pulses.push({ e: Math.floor(Math.random() * edges.length), t0: t, dur: 0.8 + Math.random() * 0.6, dir: Math.random() < 0.5 ? 1 : -1 });
      }
      for (let k = pulses.length - 1; k >= 0; k--) {
        const pu = pulses[k];
        const p = (t - pu.t0) / pu.dur;
        const [a, b] = pu.dir > 0 ? edges[pu.e] : [edges[pu.e][1], edges[pu.e][0]];
        if (p >= 1) {
          neurons[b].flash = Math.max(neurons[b].flash, 0.85);
          pulses.splice(k, 1);
          continue;
        }
        const x = P[a][0] + (P[b][0] - P[a][0]) * p;
        const y = P[a][1] + (P[b][1] - P[a][1]) * p;
        const al = Math.sin(p * Math.PI);
        ctx.fillStyle = rgba(col.glow, 0.22 * al);
        ctx.beginPath();
        ctx.arc(x, y, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = rgba(col.light ? col.glow : [255, 255, 255], 0.9 * al);
        ctx.beginPath();
        ctx.arc(x, y, 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
      // Neurons: a soft glow and a bright core; brighter near the pointer and right after a landing or a signal.
      neurons.forEach((n, i) => {
        if (vis[i] <= 0) return;
        let near = 0;
        if (pointer.on) {
          const d = Math.hypot(P[i][0] - pointer.x, P[i][1] - pointer.y);
          near = clamp01(1 - d / 140);
          if (near > 0.05) {
            ctx.strokeStyle = rgba(col.glow, near * 0.3);
            ctx.beginPath();
            ctx.moveTo(P[i][0], P[i][1]);
            ctx.lineTo(pointer.x, pointer.y);
            ctx.stroke();
          }
        }
        const glow = vis[i] * (0.5 + 0.2 * Math.sin(t * n.tw + n.ph) + n.flash * 0.8 + near * 0.6);
        ctx.fillStyle = rgba(col.glow, Math.min(0.5, glow * 0.22));
        ctx.beginPath();
        ctx.arc(P[i][0], P[i][1], n.r * (3.2 + n.flash * 2), 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = rgba(col.core, Math.min(1, glow + 0.15));
        ctx.beginPath();
        ctx.arc(P[i][0], P[i][1], n.r, 0, Math.PI * 2);
        ctx.fill();
        n.flash *= Math.exp(-dt * 2.6);
      });
      ctx.restore();
    };

    // The flight, over the whole viewport: a bright head with a short trail along a gentle arc into the card.
    const fc = flight.current;
    const fctx = fc?.getContext("2d");
    const fdpr = Math.min(1.5, dpr);
    const sizeFlight = () => {
      if (!fc) return;
      fc.width = Math.round(window.innerWidth * fdpr);
      fc.height = Math.round(window.innerHeight * fdpr);
    };
    sizeFlight();
    let flightDone = !fly;
    const drawFlight = (t: number) => {
      if (!fc || !fctx || flightDone) return;
      fctx.setTransform(fdpr, 0, 0, fdpr, 0, 0);
      fctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      const r = el.getBoundingClientRect();
      for (const n of neurons) {
        const p = (t - n.launch) / (n.land - n.launch);
        if (p <= 0 || p >= 1) {
          if (p >= 1 && n.flash === 0) n.flash = 1; // landed: it lights up in the card
          continue;
        }
        const [hx, hy] = pos(n, t);
        const tx = r.left + hx;
        const ty = r.top + hy;
        const mx = (n.sx + tx) / 2 - (ty - n.sy) * n.bend;
        const my = (n.sy + ty) / 2 + (tx - n.sx) * n.bend;
        const at = (e: number) => [(1 - e) * (1 - e) * n.sx + 2 * (1 - e) * e * mx + e * e * tx, (1 - e) * (1 - e) * n.sy + 2 * (1 - e) * e * my + e * e * ty];
        const e = ease(p);
        const [x, y] = at(e);
        const [x0, y0] = at(Math.max(0, e - 0.09));
        const fade = Math.min(1, p * 6);
        const g = fctx.createLinearGradient(x0, y0, x, y);
        g.addColorStop(0, rgba(col.glow, 0));
        g.addColorStop(1, rgba(col.glow, 0.55 * fade));
        fctx.strokeStyle = g;
        fctx.lineWidth = n.r * 1.4;
        fctx.lineCap = "round";
        fctx.beginPath();
        fctx.moveTo(x0, y0);
        fctx.lineTo(x, y);
        fctx.stroke();
        fctx.fillStyle = rgba(col.glow, 0.25 * fade);
        fctx.beginPath();
        fctx.arc(x, y, n.r * 3.4, 0, Math.PI * 2);
        fctx.fill();
        fctx.fillStyle = rgba(col.light ? col.glow : [255, 255, 255], 0.95 * fade);
        fctx.beginPath();
        fctx.arc(x, y, n.r * 1.1, 0, Math.PI * 2);
        fctx.fill();
      }
      if (t > allLanded + 0.15) {
        flightDone = true;
        setFlying(false);
      }
    };

    // Run while the card is on screen (or the flight is still going) and the tab is visible.
    let raf = 0;
    let seen = true;
    const loop = () => {
      raf = 0;
      const t = clock();
      const dt = Math.min(0.05, t - last);
      last = t;
      drawFlight(t);
      drawCard(t, dt);
      if (!reduce && (seen || !flightDone) && !document.hidden) raf = requestAnimationFrame(loop);
    };
    const kick = () => {
      if (!raf) raf = requestAnimationFrame(loop);
    };
    kick();
    const io = new IntersectionObserver(([e]) => {
      seen = e.isIntersecting;
      if (seen) kick();
    });
    io.observe(el);
    const ro = new ResizeObserver(() => {
      size();
      kick();
    });
    ro.observe(el);
    const onResize = () => {
      sizeFlight();
      kick();
    };
    window.addEventListener("resize", onResize);
    document.addEventListener("visibilitychange", kick);
    const mo = new MutationObserver(() => {
      readColours();
      kick();
    });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      Object.assign(pointer, { x: e.clientX - r.left, y: e.clientY - r.top, on: true });
    };
    const onLeave = () => {
      pointer.on = false;
    };
    if (fine && !reduce) {
      el.addEventListener("pointermove", onMove);
      el.addEventListener("pointerleave", onLeave);
    }
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      mo.disconnect();
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", kick);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return (
    <>
      <div ref={card} className="name-card glass" data-glass="lens">
        <canvas ref={inner} className="name-card-neurons" aria-hidden="true" />
        <div className="name-card-body">{children}</div>
      </div>
      {flying && <canvas ref={flight} className="name-card-flight" aria-hidden="true" />}
    </>
  );
}
