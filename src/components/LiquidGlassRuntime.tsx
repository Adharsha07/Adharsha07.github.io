"use client";

import { useEffect } from "react";
import { attachLiquidGlass, refractionSupported } from "@/lib/liquidGlass";

/**
 * Brings the page's glass to life, once for the whole document:
 * - refraction (lib/liquidGlass.ts) on every `[data-glass="refract"]` surface (nav, project cards) and every `.btn`,
 *   including ones added later, baked lazily near the viewport at idle time; Chromium with a fine pointer and a
 *   wide window only, elsewhere the CSS frosted fallback stays;
 * - light that follows the pointer: the glass under it gets a specular spot at the pointer (`--mx`, `--my`) and every
 *   rim turns its iridescent sheen toward the pointer (`--la` on the root), the cue that reads as Fresnel.
 * Fine pointers only for the lighting; nothing runs under reduced motion beyond static refraction.
 */
export default function LiquidGlassRuntime() {
  useEffect(() => {
    const cleanups = new Map<Element, () => void>();
    // Baking a displacement map is per-pixel work on the main thread, so it happens lazily: only for surfaces near
    // the viewport, at idle time, one per idle slice. Phones and small windows keep the frosted CSS fallback.
    const wantRefraction = refractionSupported() && window.matchMedia("(min-width: 768px) and (pointer: fine)").matches;
    const queue: HTMLElement[] = [];
    const idle = (cb: () => void) => ("requestIdleCallback" in window ? requestIdleCallback(cb, { timeout: 1500 }) : setTimeout(cb, 200));
    let pumping = false;
    const pump = () => {
      const node = queue.shift();
      if (!node) {
        pumping = false;
        return;
      }
      if (node.isConnected && !cleanups.has(node)) {
        // The top bar floats over scrolling text: it keeps the refractive rim but frosts heavily (menu-tier blur).
        // Large glass over a moving backdrop (data-glass="lens") refracts in a single pass, without dispersion.
        const opts = node.classList.contains("glass--bar") ? { blurRadius: 22 } : node.dataset.glass === "lens" ? { dispersion: 0 } : {};
        cleanups.set(node, attachLiquidGlass(node, opts));
      }
      idle(pump);
    };
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          io.unobserve(e.target);
          queue.push(e.target as HTMLElement);
        }
        if (queue.length && !pumping) {
          pumping = true;
          idle(pump);
        }
      },
      { rootMargin: "300px 0px" },
    );
    const seen = new WeakSet<Element>();
    const attach = (root: ParentNode) => {
      root.querySelectorAll<HTMLElement>('[data-glass="refract"], [data-glass="lens"], .btn').forEach((node) => {
        if (seen.has(node)) return;
        seen.add(node);
        io.observe(node);
      });
    };
    const sweep = () => {
      for (const [node, off] of cleanups) {
        if (!node.isConnected) {
          off();
          cleanups.delete(node);
        }
      }
    };
    let mo: MutationObserver | null = null;
    let moRaf = 0;
    if (wantRefraction) {
      idle(() => attach(document));
      mo = new MutationObserver(() => {
        if (moRaf) return;
        moRaf = requestAnimationFrame(() => {
          moRaf = 0;
          sweep();
          attach(document);
        });
      });
      mo.observe(document.body, { childList: true, subtree: true });
    }

    const fine = window.matchMedia("(pointer: fine)").matches;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let lit: HTMLElement | null = null;
    let last: PointerEvent | null = null;
    const apply = () => {
      raf = 0;
      const e = last;
      if (!e) return;
      const root = document.documentElement;
      const angle = (Math.atan2(e.clientY - innerHeight / 2, e.clientX - innerWidth / 2) * 180) / Math.PI + 90;
      root.style.setProperty("--la", `${angle.toFixed(1)}deg`);
      const target = (e.target instanceof Element ? e.target.closest<HTMLElement>(".glass, .btn") : null) ?? null;
      if (lit && lit !== target) lit.style.removeProperty("--lit");
      lit = target;
      if (target) {
        const r = target.getBoundingClientRect();
        target.style.setProperty("--mx", `${(((e.clientX - r.left) / r.width) * 100).toFixed(1)}%`);
        target.style.setProperty("--my", `${(((e.clientY - r.top) / r.height) * 100).toFixed(1)}%`);
        target.style.setProperty("--lit", "1");
      }
    };
    const onMove = (e: PointerEvent) => {
      last = e;
      if (!raf) raf = requestAnimationFrame(apply);
    };
    if (fine && !reduce) window.addEventListener("pointermove", onMove, { passive: true });

    return () => {
      mo?.disconnect();
      io.disconnect();
      cancelAnimationFrame(moRaf);
      for (const off of cleanups.values()) off();
      cleanups.clear();
      window.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(raf);
    };
  }, []);
  return null;
}
