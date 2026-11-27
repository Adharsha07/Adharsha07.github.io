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

export type ArchNode = { id: string; label: string; group: "client" | "api" | "agent" | "model" | "store" | "offline"; detail: string };

export const archNodes: ArchNode[] = [
  { id: "analyst", label: "Investigator", group: "client", detail: "Works the flagged queue, reads evidence, approves or rejects recommendations." },
  { id: "ui", label: "Streamlit UI", group: "client", detail: "Five pages. Talks to the backend over HTTP with an API key only; never touches the database or models directly." },
  { id: "api", label: "FastAPI routes", group: "api", detail: "X-API-Key auth. Starts investigations as background tasks and returns 202 with an investigation id." },
  { id: "service", label: "InvestigationService", group: "agent", detail: "Owns the investigation lifecycle: start, resume on decision, status." },
  { id: "graph", label: "LangGraph StateGraph", group: "agent", detail: "load_context → score_and_explain → retrieve_evidence → write_narrative → recommend → interrupt → finalize." },
  { id: "scorer", label: "FraudScorer", group: "model", detail: "Loads the current model version; same feature code online and offline to avoid training/serving skew. Returns probability, risk band and SHAP values." },
  { id: "retriever", label: "PolicyRetriever", group: "model", detail: "Embedding search over policy chunks; BM25 fallback when vector search finds nothing." },
  { id: "llm", label: "LLM provider", group: "model", detail: "Ollama llama3.2:3b on localhost, or a deterministic template provider." },
  { id: "registry", label: "Model registry", group: "store", detail: "Versioned artifacts with metrics.json and registry.json; retrain promotes a new version." },
  { id: "appdb", label: "app.db (SQLite)", group: "store", detail: "Transactions, scores, investigations, audit_log and policy_chunks, in WAL mode." },
  { id: "ckpt", label: "checkpoints.db", group: "store", detail: "LangGraph SqliteSaver: lets an interrupted run resume after the human decision." },
  { id: "offline", label: "Offline CLI", group: "offline", detail: "generate → ingest (pydantic validation) → train → score-all, plus index-policies." },
];

export const archEdges: [string, string, string?][] = [
  ["analyst", "ui"],
  ["ui", "api", "HTTP + key"],
  ["api", "service"],
  ["service", "graph"],
  ["graph", "scorer"],
  ["graph", "retriever"],
  ["graph", "llm"],
  ["graph", "ckpt"],
  ["scorer", "registry"],
  ["service", "appdb"],
  ["retriever", "appdb"],
  ["offline", "registry"],
  ["offline", "appdb"],
];
