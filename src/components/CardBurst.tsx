"use client";

import { useEffect, useRef } from "react";
import { hexToRgb } from "@/lib/dotSphere";

/**
 * A one-shot particle burst across a whole project card: when `active` turns on, a few hundred dotted particles
 * fly out from the card's form and fade within about a second. Decorative (aria-hidden), skipped under reduced
 * motion, and the canvas only draws during the burst itself.
 */
export default function CardBurst({ active, originX = 78, originY = 70 }: { active: boolean; originX?: number; originY?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!active || !canvas || !ctx) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    // Pin the canvas to the card's size at the click: the card then grows, and a stretching canvas would smear.
    const card = canvas.parentElement?.getBoundingClientRect() ?? canvas.getBoundingClientRect();
    canvas.style.width = `${card.width}px`;
    canvas.style.height = `${card.height}px`;
    const box = { width: card.width, height: card.height };
    canvas.width = Math.round(box.width * dpr);
    canvas.height = Math.round(box.height * dpr);
    const cs = getComputedStyle(canvas);
    const [r, g, b] = hexToRgb(cs.getPropertyValue("--pc").trim() || cs.getPropertyValue("--signal"));
    const [r2, g2, b2] = hexToRgb(cs.getPropertyValue("--signal-2"), [103, 92, 156]);
    const ox = originX * dpr;
    const oy = Math.min(originY, box.height / 2) * dpr;
    const reach = Math.hypot(box.width, box.height) * dpr;
    const N = 260;
    const parts = Array.from({ length: N }, (_, i) => {
      const a = Math.random() * Math.PI * 2;
      // Most particles head across the card (to the right); a few scatter back.
      const bias = Math.random() < 0.8 ? Math.cos(a) * 0.5 + 0.5 : Math.random() * 0.3;
      const dist = reach * (0.12 + Math.random() * 0.5) * (0.4 + bias);
      return { a: i % 5 === 0 ? Math.PI + (Math.random() - 0.5) : a * 0.5 - Math.PI / 4, dist, size: (0.6 + Math.random() * 1.6) * dpr, accent: i % 11 === 0, delay: Math.random() * 0.12 };
    });
    const start = performance.now();
    const DUR = 1100;
    let raf = 0;
    const frame = (now: number) => {
      const t = Math.max(0, (now - start) / DUR); // the first rAF timestamp can precede `start`
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (t >= 1) return;
      // Shockwave ring.
      const ring = 1 - Math.pow(1 - Math.min(1, t * 1.6), 3);
      ctx.strokeStyle = `rgba(${r},${g},${b},${(0.45 * (1 - Math.min(1, t * 1.6))).toFixed(3)})`;
      ctx.lineWidth = 1.2 * dpr;
      ctx.beginPath();
      ctx.arc(ox, oy, 20 * dpr + ring * reach * 0.35, 0, Math.PI * 2);
      ctx.stroke();
      for (const p of parts) {
        const k = Math.max(0, Math.min(1, (t - p.delay) / (1 - p.delay)));
        if (k <= 0) continue;
        const e = 1 - Math.pow(1 - k, 3);
        const x = ox + Math.cos(p.a) * p.dist * e;
        const y = oy + Math.sin(p.a) * p.dist * e * 0.55;
        ctx.globalAlpha = (1 - k) * 0.85;
        ctx.fillStyle = p.accent ? `rgb(${r2},${g2},${b2})` : `rgb(${r},${g},${b})`;
        ctx.beginPath();
        ctx.arc(x, y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    };
  }, [active, originX, originY]);

  return <canvas ref={ref} className="card-burst" aria-hidden="true" />;
}
