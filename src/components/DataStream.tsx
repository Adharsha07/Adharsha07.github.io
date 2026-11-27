/**
 * Data-stream visual behind the thesis: many signal lines gather into one narrow channel and fan back out
 * (input → model → many outputs). Pure SVG + CSS: a dash pattern drifts along each line; its strength follows
 * the thesis scroll progress through the --p custom property. Static under reduced motion.
 */
function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export default function DataStream() {
  const rand = rng(23);
  const W = 1200;
  const H = 600;
  const pinchX = 880; // right of the text column, so the bright core never sits behind words
  const pinchY = 300;
  const lines = Array.from({ length: 34 }, (_, i) => {
    const t = i / 33;
    const yIn = 60 + t * 480 + (rand() - 0.5) * 30;
    const yOut = -40 + t * 680 + (rand() - 0.5) * 40;
    const spread = (t - 0.5) * 14;
    const d = `M0 ${yIn.toFixed(1)} C ${(pinchX * 0.55).toFixed(0)} ${yIn.toFixed(1)}, ${(pinchX * 0.75).toFixed(0)} ${(pinchY + spread).toFixed(1)}, ${pinchX} ${(pinchY + spread).toFixed(1)} S ${(pinchX + (W - pinchX) * 0.5).toFixed(0)} ${yOut.toFixed(1)}, ${W} ${yOut.toFixed(1)}`;
    return { d, dur: (6 + rand() * 6).toFixed(1), delay: (-rand() * 10).toFixed(1), hot: rand() < 0.18, w: rand() < 0.3 ? 1.4 : 0.8 };
  });
  return (
    <svg className="data-stream" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="ds-fade" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="var(--signal)" stopOpacity="0" />
          <stop offset="0.3" stopColor="var(--signal)" stopOpacity="0.9" />
          <stop offset="0.75" stopColor="var(--signal)" stopOpacity="0.7" />
          <stop offset="1" stopColor="var(--signal-2)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <g fill="none" stroke="url(#ds-fade)">
        {lines.map((l, i) => (
          <path key={`b${i}`} d={l.d} strokeWidth={l.w} className="ds-base" />
        ))}
        {lines.map((l, i) => (
          <path
            key={`f${i}`}
            d={l.d}
            strokeWidth={l.hot ? 2 : 1.2}
            className={`ds-flow ${l.hot ? "hot" : ""}`}
            style={{ animationDuration: `${l.dur}s`, animationDelay: `${l.delay}s` }}
          />
        ))}
      </g>
      <circle cx={pinchX} cy={pinchY} r="5" className="ds-core" />
    </svg>
  );
}
