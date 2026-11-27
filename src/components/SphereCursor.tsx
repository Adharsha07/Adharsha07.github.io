"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { DotSphere, hexToRgb } from "@/lib/dotSphere";

const INTERACTIVE = 'a, button, [role="button"], [role="tab"], input, select, textarea, label, summary, [tabindex]:not([tabindex="-1"])';

/**
 * The pointer as a small glowing, spinning dotted sphere (after the user's first sphere reference).
 * Only for a fine pointer (mouse or pen), never on touch, under reduced motion or in forced-colors mode,
 * where the system cursor stays. The sphere's centre is the exact hotspot; it grows over interactive
 * elements and presses in on click.
 */
const QUERIES = ["(pointer: fine)", "(prefers-reduced-motion: reduce)", "(forced-colors: active)"];
function subscribe(cb: () => void) {
  const mqs = QUERIES.map((q) => window.matchMedia(q));
  mqs.forEach((m) => m.addEventListener("change", cb));
  return () => mqs.forEach((m) => m.removeEventListener("change", cb));
}
const wanted = () => {
  const [fine, reduce, forced] = QUERIES.map((q) => window.matchMedia(q).matches);
  return fine && !reduce && !forced;
};

export default function SphereCursor() {
  const ref = useRef<HTMLCanvasElement>(null);
  // Server snapshot is false, so the canvas only exists in the browser when the cursor is actually wanted.
  const on = useSyncExternalStore(subscribe, wanted, () => false);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!on || !canvas || !ctx) return;

    const SIZE = 84; // CSS px
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = SIZE * dpr;
    canvas.height = SIZE * dpr;
    const sphere = new DotSphere({ count: 120, edges: false, seed: 3 });
    const html = document.documentElement;
    html.classList.add("sphere-cursor-on");

    const colors = { signal: hexToRgb("#46e3ff"), paper: hexToRgb("#e6eeff"), light: false };
    const readColors = () => {
      const cs = getComputedStyle(html);
      colors.signal = hexToRgb(cs.getPropertyValue("--signal"));
      colors.paper = hexToRgb(cs.getPropertyValue("--paper"), [230, 238, 255]);
      colors.light = html.dataset.theme === "light";
    };
    readColors();
    const mo = new MutationObserver(readColors);
    mo.observe(html, { attributes: true, attributeFilter: ["data-theme"] });

    const s = { x: -200, y: -200, visible: false, hover: false, down: false, scale: 1, size: 1 };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      s.x = e.clientX;
      s.y = e.clientY;
      if (!s.visible) {
        s.visible = true;
        canvas.style.opacity = "1";
      }
    };
    const onOver = (e: PointerEvent) => {
      s.hover = !!(e.target as Element | null)?.closest?.(INTERACTIVE);
    };
    const onLeave = () => {
      s.visible = false;
      canvas.style.opacity = "0";
    };
    const onDown = () => (s.down = true);
    const onUp = () => (s.down = false);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerover", onOver, { passive: true });
    window.addEventListener("pointerdown", onDown, { passive: true });
    window.addEventListener("pointerup", onUp, { passive: true });
    document.documentElement.addEventListener("mouseleave", onLeave);

    let raf = 0;
    const start = performance.now();
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const t = (now - start) / 1000;
      // Ease size between rest, hover and press so changes feel physical, never jumpy.
      const target = (s.hover ? 1.55 : 1) * (s.down ? 0.82 : 1);
      s.size += (target - s.size) * 0.22;
      canvas.style.transform = `translate3d(${s.x - SIZE / 2}px, ${s.y - SIZE / 2}px, 0)`;
      const W = canvas.width;
      ctx.clearRect(0, 0, W, W);
      sphere.draw(ctx, {
        cx: W / 2,
        cy: W / 2,
        R: 11 * dpr * s.size,
        rotY: t * (s.hover ? 1.6 : 0.9),
        rotX: 0.45,
        intro: 1,
        burst: 0,
        color: colors.signal,
        highlight: colors.paper,
        light: colors.light,
        dot: 0.95 * dpr,
        edgeAlpha: 0,
        glow: s.hover ? 1 : 0.85,
      });
      // The hotspot: a crisp centre dot so aiming stays precise.
      ctx.fillStyle = colors.light ? "rgba(10,19,48,0.9)" : "rgba(230,238,255,0.95)";
      ctx.beginPath();
      ctx.arc(W / 2, W / 2, 1.6 * dpr, 0, Math.PI * 2);
      ctx.fill();
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      mo.disconnect();
      html.classList.remove("sphere-cursor-on");
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerover", onOver);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      document.documentElement.removeEventListener("mouseleave", onLeave);
    };
  }, [on]);

  return on ? <canvas ref={ref} className="sphere-cursor" aria-hidden="true" /> : null;
}
