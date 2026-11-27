"use client";

import dynamic from "next/dynamic";
import type { DemoId } from "@/content/caseStudies";

// Each case study loads only its own demo.
const DEMOS: Record<DemoId, React.ComponentType> = {
  rag: dynamic(() => import("./demos/RagDemo"), { ssr: false, loading: () => <p className="demo-empty">Loading the simulation…</p> }),
  fraud: dynamic(() => import("./demos/FraudDemo"), { ssr: false, loading: () => <p className="demo-empty">Loading the simulation…</p> }),
  pipeline: dynamic(() => import("./demos/PipelineDemo"), { ssr: false, loading: () => <p className="demo-empty">Loading the simulation…</p> }),
  forecast: dynamic(() => import("./demos/ForecastDemo"), { ssr: false, loading: () => <p className="demo-empty">Loading the simulation…</p> }),
  dashboard: dynamic(() => import("./demos/DashboardDemo"), { ssr: false, loading: () => <p className="demo-empty">Loading the simulation…</p> }),
};

export default function CaseDemo({ id }: { id: DemoId }) {
  const Demo = DEMOS[id];
  return <Demo />;
}
