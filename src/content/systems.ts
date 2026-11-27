/**
 * Diagrams for the L3 · agents section.
 * Source: ~/Documents/fraud-intelligence-platform/docs/ARCHITECTURE.md (component diagram, data flow, sequence)
 * and docs/TASKS.md (BM25 fallback on zero vector hits; Ollama or template LLM provider).
 */

export type StepNode = { id: string; label: string; detail: string; kind?: "human" | "fallback" | "io" };

export const runNodes: StepNode[] = [
  { id: "request", label: "POST /investigations", detail: "Analyst opens an investigation on a flagged transaction", kind: "io" },
  { id: "load_context", label: "load_context", detail: "Transaction and account history from SQLite" },
  { id: "score", label: "score_and_explain", detail: "Gradient-boosted risk score with SHAP contributions" },
  { id: "retrieve", label: "retrieve_evidence", detail: "Policy chunks by embedding similarity" },
  { id: "narrate", label: "write_narrative", detail: "Local LLM via Ollama drafts the case narrative" },
  { id: "recommend", label: "recommend", detail: "Recommended action with rationale" },
  { id: "approval", label: "interrupt · approval", detail: "Graph pauses at awaiting_approval", kind: "human" },
  { id: "finalize", label: "finalize", detail: "Decision to audit_log, Markdown report rendered", kind: "io" },
  { id: "bm25", label: "BM25 fallback", detail: "Used when vector search returns no hits", kind: "fallback" },
  { id: "template", label: "template narrative", detail: "Used when the LLM provider is unavailable", kind: "fallback" },
];

export const runEdges: [string, string][] = [
  ["request", "load_context"],
  ["load_context", "score"],
  ["score", "retrieve"],
  ["retrieve", "narrate"],
  ["narrate", "recommend"],
  ["recommend", "approval"],
  ["approval", "finalize"],
  ["retrieve", "bm25"],
  ["bm25", "narrate"],
  ["narrate", "template"],
  ["template", "recommend"],
];
