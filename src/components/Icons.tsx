/** Authored 16px stroke icons, one weight (1.5) and one cap style, so every mark belongs to the same set. */
type P = { className?: string };
const base = {
  width: 16,
  height: 16,
  viewBox: "0 0 16 16",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.5,
  strokeLinecap: "square" as const,
  "aria-hidden": true,
  focusable: false,
};

export const ArrowRight = ({ className }: P) => (
  <svg {...base} className={className}>
    <path d="M2.5 8h10M9 4.5 12.5 8 9 11.5" />
  </svg>
);

export const ArrowLeft = ({ className }: P) => (
  <svg {...base} className={className}>
    <path d="M13.5 8h-10M7 4.5 3.5 8 7 11.5" />
  </svg>
);

export const ArrowUpRight = ({ className }: P) => (
  <svg {...base} className={className}>
    <path d="M5 11 11 5M6 4.5h5.5V10" />
  </svg>
);

export const ArrowDown = ({ className }: P) => (
  <svg {...base} className={className}>
    <path d="M8 2.5v10M4.5 9 8 12.5 11.5 9" />
  </svg>
);

export const Check = ({ className }: P) => (
  <svg {...base} className={className}>
    <path d="m3 8.5 3 3 7-7" />
  </svg>
);

export const Menu = ({ className }: P) => (
  <svg {...base} className={className}>
    <path d="M2.5 5h11M2.5 11h11" />
  </svg>
);

export const Close = ({ className }: P) => (
  <svg {...base} className={className}>
    <path d="m3.5 3.5 9 9M12.5 3.5l-9 9" />
  </svg>
);
