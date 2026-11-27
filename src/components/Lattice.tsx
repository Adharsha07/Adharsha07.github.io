"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";

const SphereScene = dynamic(() => import("./SphereScene"), { ssr: false });

function canUse3D() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  const nav = navigator as Navigator & { connection?: { saveData?: boolean }; deviceMemory?: number };
  if (nav.connection?.saveData) return false;
  // Phones and narrow windows get the static lattice: saves ~0.9 MB of JS and battery.
  if (window.innerWidth < 768) return false;
  if ((nav.hardwareConcurrency ?? 8) <= 2) return false;
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

/** Fixed background layer: static SVG sphere first, upgraded to the WebGL network sphere when suitable. */
export default function Lattice({ fallback }: { fallback: React.ReactNode }) {
  const [use3D, setUse3D] = useState(false);
  const [ready, setReady] = useState(false);
  const layer = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!canUse3D()) return;
    // The network wakes when the visitor arrives: first pointer move, scroll, touch or key.
    // Keeps Three.js (~0.9 MB) off the critical path; the static lattice shows until then.
    const events = ["pointermove", "scroll", "touchstart", "keydown", "wheel"] as const;
    let done = false;
    const start = () => {
      if (done) return;
      done = true;
      events.forEach((e) => window.removeEventListener(e, start));
      setUse3D(true);
    };
    events.forEach((e) => window.addEventListener(e, start, { passive: true, once: true }));
    return () => events.forEach((e) => window.removeEventListener(e, start));
  }, []);

  // Dim the lattice once the visitor leaves the hero, so it never competes with reading.
  useEffect(() => {
    const el = layer.current;
    if (!el) return;
    const onScroll = () => {
      const t = Math.min(1, window.scrollY / (window.innerHeight * 0.8));
      el.style.setProperty("--lattice-o", String(1 - t * 0.82));
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div ref={layer} className="lattice-layer pointer-events-none fixed inset-0 z-0" aria-hidden="true">
      <div className={`lattice-fallback absolute inset-0 transition-opacity duration-700 ${ready ? "opacity-0" : "opacity-100"}`}>
        {fallback}
      </div>
      {use3D && (
        <div className={`absolute inset-0 transition-opacity duration-1000 ${ready ? "opacity-100" : "opacity-0"}`}>
          <SphereScene onReady={() => setReady(true)} />
        </div>
      )}
    </div>
  );
}
