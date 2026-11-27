import type { ReactNode } from "react";

/** Frame for every case-study demo: always labelled as an illustrative simulation on synthetic data. */
export default function DemoShell({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
  return (
    <div className="demo glass">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h3 className="t-heading">{title}</h3>
        <p className="demo-badge t-data">Illustrative portfolio simulation · synthetic data</p>
      </div>
      <p className="mt-3 max-w-[70ch] text-paper-dim">{intro}</p>
      <div className="mt-8">{children}</div>
    </div>
  );
}
