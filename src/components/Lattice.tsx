"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import MiniSphere from "./MiniSphere";

const SphereScene = dynamic(() => import("./SphereScene"), { ssr: false });

type Mode = "static" | "canvas" | "webgl";

function pickMode(): Mode {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return "static";
  const nav = navigator as Navigator & { connection?: { saveData?: boolean } };
  if (nav.connection?.saveData) return "static";
  // Phones and narrow windows: the light Canvas 2D sphere (no ~0.9 MB Three.js download).
  if (window.innerWidth < 768 || (nav.hardwareConcurrency ?? 8) <= 2) return "canvas";
  try {
    const c = document.createElement("canvas");
    return c.getContext("webgl2") || c.getContext("webgl") ? "webgl" : "canvas";
  } catch {
    return "canvas";
  }
}

/**
 * Fixed background layer. The static SVG sphere paints first (no JS needed); as soon as the page is idle the
 * animated sphere replaces it and plays its arrival: a scattered cloud condensing into the globe.
 */
export default function Lattice({ fallback }: { fallback: React.ReactNode }) {
  const [mode, setMode] = useState<Mode>("static");
  const [ready, setReady] = useState(false);
  const layer = useRef<HTMLDivElement>(null);
  const onReady = useCallback(() => setReady(true), []);

  useEffect(() => {
    const m = pickMode();
    if (m === "static") return;
    // Start right after first paint, without competing with it.
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    const go = () => setMode(m);
    if (w.requestIdleCallback) {
      const id = w.requestIdleCallback(go, { timeout: 900 });
      return () => w.cancelIdleCallback?.(id);
    }
    const t = window.setTimeout(go, 300);
    return () => window.clearTimeout(t);
  }, []);

  // Fade the sphere once the visitor leaves the hero, so it never competes with reading. The fade starts a
  // little later than the dispersal, so the particles leaving the sphere stay visible.
  useEffect(() => {
    const el = layer.current;
    if (!el) return;
    const onScroll = () => {
      const t = Math.min(1, Math.max(0, (window.scrollY - window.innerHeight * 0.3) / (window.innerHeight * 0.9)));
      el.style.setProperty("--lattice-o", String(1 - t * 0.88));
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div ref={layer} className="lattice-layer pointer-events-none fixed inset-0 z-0" aria-hidden="true">
      <div className={`lattice-fallback absolute inset-0 transition-opacity delay-200 duration-700 ${ready ? "opacity-0" : "opacity-100"}`}>
        {fallback}
      </div>
      {mode === "canvas" && (
        <div className={`absolute inset-0 transition-opacity duration-700 ${ready ? "opacity-100" : "opacity-0"}`}>
          <div className="sphere-fallback">
            <MiniSphere onReady={onReady} />
          </div>
        </div>
      )}
      {mode === "webgl" && (
        <div className={`absolute inset-0 transition-opacity duration-700 ${ready ? "opacity-100" : "opacity-0"}`}>
          <SphereScene onReady={onReady} />
        </div>
      )}
    </div>
  );
}
