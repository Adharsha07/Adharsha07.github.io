/**
 * Particle budget for the Experience field, from the device (kept out of ExperienceField so checking it does not
 * load Three.js). Cached: it is read through useSyncExternalStore, which needs a stable snapshot.
 */
export type Quality = { n: number; m: number; pulses: number; dpr: number };

let quality: Quality | null = null;
export function getQuality(): Quality {
  if (quality) return quality;
  const cores = navigator.hardwareConcurrency || 4;
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
  const small = window.matchMedia("(max-width: 767px)").matches;
  quality = small
    ? { n: 2400, m: 300, pulses: 90, dpr: 1.25 }
    : cores >= 8 && mem >= 8
      ? { n: 7000, m: 520, pulses: 180, dpr: 1.5 }
      : cores >= 4
        ? { n: 4200, m: 420, pulses: 130, dpr: 1.25 }
        : { n: 2400, m: 300, pulses: 90, dpr: 1 };
  return quality;
}

let gl: "on" | "off" | null = null;
/** WebGL available and the visitor has not asked to save data. */
export function getGl(): "on" | "off" {
  if (gl) return gl;
  const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
  const c = document.createElement("canvas");
  gl = !saveData && !!(c.getContext("webgl2") || c.getContext("webgl")) ? "on" : "off";
  return gl;
}
