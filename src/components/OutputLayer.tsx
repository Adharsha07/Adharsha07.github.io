/**
 * The last layer of the forward pass, beside the contact links: the previous layer's neurons fully connected to three
 * output neurons, one per channel, with signals flowing into them. Hovering or focusing a contact button lights that
 * channel (globals.css, `.out-layer`). Decorative: the buttons beside it are the links. No script.
 */

const HIDDEN = [62, 141, 220, 299, 378];
const OUT = [
  { ch: "email", label: "email", y: 104 },
  { ch: "linkedin", label: "LinkedIn", y: 220 },
  { ch: "github", label: "GitHub", y: 336 },
];
const H = 176; // x of the previous layer
const O = 404; // x of the output layer
const path = (hy: number, oy: number) => `M${H} ${hy}C${H + 110} ${hy} ${O - 110} ${oy} ${O} ${oy}`;

export default function OutputLayer() {
  return (
    <svg viewBox="0 0 540 440" className="out-layer" aria-hidden="true" focusable="false">
      {/* The pass arriving from the layers above. */}
      {HIDDEN.map((hy, i) => (
        <path key={hy} d={`M0 ${40 + i * 90}C90 ${40 + i * 90} 90 ${hy} ${H} ${hy}`} className="out-in" />
      ))}
      {OUT.map((o, k) => (
        <g key={o.ch} data-ch-layer={o.ch} className="out-ch">
          {HIDDEN.map((hy) => (
            <path key={hy} d={path(hy, o.y)} className="out-link" />
          ))}
          {[HIDDEN[k], HIDDEN[(k + 2) % 5]].map((hy, j) => (
            <circle key={hy} r="3.2" className="out-dot">
              <animateMotion dur="2.4s" begin={`-${(k * 0.8 + j * 1.2).toFixed(1)}s`} repeatCount="indefinite" path={path(hy, o.y)} />
            </circle>
          ))}
          <circle cx={O} cy={o.y} r="30" className="out-glow" />
          <circle cx={O} cy={o.y} r="16" className="out-node" />
          <circle cx={O} cy={o.y} r="5.5" className="out-core" />
          <text x={O + 30} y={o.y + 5} className="out-label">
            {o.label}
          </text>
        </g>
      ))}
      {HIDDEN.map((hy) => (
        <circle key={hy} cx={H} cy={hy} r="8" className="out-hidden" />
      ))}
    </svg>
  );
}
