/**
 * Retrieval pathways for the fraud platform's retrieve_evidence step (source: fraud-intelligence-platform
 * docs/ARCHITECTURE.md): the investigation context is embedded (Ollama nomic-embed-text), compared against the
 * policy_chunks index, and the closest chunks return as evidence. Signal dots run a few passes, then rest.
 */
const COLS = 5;
const ROWS = 3;
const MATCHED = new Set([1, 7, 13]);

export default function RetrievalPaths() {
  const W = 1200;
  const H = 300;
  const qx = 70;
  const ex = 330;
  const cy = 150;
  const gx = 600;
  const cw = 80;
  const ch = 62;
  const gapX = 18;
  const gapY = 22;
  const gridH = ROWS * ch + (ROWS - 1) * gapY;
  const gy = cy - gridH / 2;
  const outX = 1165;

  const cards = Array.from({ length: COLS * ROWS }, (_, i) => {
    const c = i % COLS;
    const r = Math.floor(i / COLS);
    return { i, x: gx + c * (cw + gapX), y: gy + r * (ch + gapY), hit: MATCHED.has(i) };
  });
  const toCard = (x: number, y: number) =>
    `M${ex + 34} ${cy} C ${ex + 140} ${cy}, ${x - 120} ${y + ch / 2}, ${x} ${y + ch / 2}`;
  const fromCard = (x: number, y: number) =>
    `M${x + cw} ${y + ch / 2} C ${x + cw + 60} ${y + ch / 2}, ${outX - 70} ${cy}, ${outX - 14} ${cy}`;

  return (
    <figure className="retrieval mt-10 hidden sm:block" role="img" aria-label="Retrieval: the investigation context is embedded, compared against indexed policy chunks, and the three closest chunks return as evidence for the agent.">
      <svg viewBox={`0 0 ${W} ${H}`} focusable="false" aria-hidden="true">
        <defs>
          <radialGradient id="rp-glow">
            <stop offset="0" stopColor="var(--signal)" stopOpacity="0.55" />
            <stop offset="1" stopColor="var(--signal)" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* query → embed */}
        <path d={`M${qx + 26} ${cy} L ${ex - 34} ${cy}`} className="rp-line hot" />

        {/* embed → every chunk (faint), matches bright */}
        {cards.map((c) => (
          <path key={`l${c.i}`} id={`rp-in-${c.i}`} d={toCard(c.x, c.y)} className={`rp-line ${c.hit ? "hot" : ""}`} />
        ))}
        {cards
          .filter((c) => c.hit)
          .map((c) => (
            <path key={`o${c.i}`} id={`rp-out-${c.i}`} d={fromCard(c.x, c.y)} className="rp-line hot" />
          ))}

        {/* nodes */}
        <circle cx={qx} cy={cy} r="60" fill="url(#rp-glow)" />
        <circle cx={qx} cy={cy} r="24" className="rp-node" />
        <circle cx={ex} cy={cy} r="80" fill="url(#rp-glow)" opacity="0.7" />
        <rect x={ex - 32} y={cy - 32} width="64" height="64" rx="4" className="rp-node" transform={`rotate(45 ${ex} ${cy})`} />
        <circle cx={outX} cy={cy} r="60" fill="url(#rp-glow)" />
        <circle cx={outX} cy={cy} r="14" className="rp-node out" />

        {/* chunk cards */}
        {cards.map((c) => (
          <g key={`c${c.i}`} className={`rp-card ${c.hit ? "hit" : ""}`}>
            <rect x={c.x} y={c.y} width={cw} height={ch} rx="3" />
            <path d={`M${c.x + 12} ${c.y + 18} h${cw - 34} M${c.x + 12} ${c.y + 30} h${cw - 24} M${c.x + 12} ${c.y + 42} h${cw - 48}`} />
          </g>
        ))}

        {/* signals */}
        {cards
          .filter((c) => c.hit)
          .map((c, k) => (
            <g key={`s${c.i}`} className="rp-signal">
              <circle r="3.5" visibility="hidden">
                <set attributeName="visibility" to="visible" begin={`${k * 0.35}s`} />
                <animateMotion dur="1.6s" begin={`${k * 0.35}s`} repeatCount="4" fill="freeze">
                  <mpath href={`#rp-in-${c.i}`} />
                </animateMotion>
              </circle>
              <circle r="3.5" visibility="hidden">
                <set attributeName="visibility" to="visible" begin={`${0.8 + k * 0.35}s`} />
                <animateMotion dur="1.6s" begin={`${0.8 + k * 0.35}s`} repeatCount="4" fill="freeze">
                  <mpath href={`#rp-out-${c.i}`} />
                </animateMotion>
              </circle>
            </g>
          ))}

        {/* labels: names from the platform's architecture */}
        <text x={qx} y={cy + 58} className="rp-label">context</text>
        <text x={ex} y={cy + 68} className="rp-label">embed</text>
        <text x={ex} y={cy + 84} className="rp-label dim">nomic-embed-text</text>
        <text x={gx + (COLS * (cw + gapX) - gapX) / 2} y={gy - 14} className="rp-label">policy_chunks · similarity search</text>
        <text x={outX} y={cy + 40} className="rp-label">evidence</text>
      </svg>
    </figure>
  );
}
