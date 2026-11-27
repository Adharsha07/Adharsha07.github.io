/**
 * System architecture of the fraud intelligence platform, as a traceable map.
 * Source of every fact: ~/Documents/fraud-intelligence-platform/docs/ARCHITECTURE.md (component diagram,
 * data flow 1–8, investigation sequence) and docs/TASKS.md (BM25 fallback, model versions endpoint).
 *
 * Geometry is in a 1220 × 660 viewBox. Layout rule: state the agent reads and writes sits LEFT of the graph,
 * compute it calls sits RIGHT, so every step connects with one straight line and no edge crosses another.
 */

export type ArchKind = "person" | "ui" | "api" | "service" | "graph" | "component" | "store" | "file" | "model" | "cli";

export type ArchNode = {
  id: string;
  label: string;
  sub: string;
  kind: ArchKind;
  group: string; // card group for the narrow view
  detail: string;
  rect: { x: number; y: number; w: number; h: number };
};

export type ArchChip = { id: string; parent: "graph" | "cli"; label: string; index: number; y: number; detail: string; human?: boolean };

export type ArchEdge = { id: string; from: string; to: string; points: [number, number][]; label?: string; labelAt?: [number, number] };

export type ArchBoundary = { id: string; label: string; x: number; y: number; w: number; h: number; labelPos?: "top" | "bottom" };

export type FlowStep = { text: string; ids: string[] };
export type Flow = { id: string; label: string; summary: string; steps: FlowStep[] };

export const VIEW = { w: 1220, h: 660 };

// Rows shared by the graph's steps and everything they connect to (y centres).
const R = { load: 200, score: 258, retrieve: 316, narrate: 374, recommend: 432, interrupt: 490, finalize: 548 };
const STORE_X = 190;
const COMP_X = 820;
const RUN_X = 1030;
const NODE_W = 150;
const NODE_H = 44;
const row = (y: number) => ({ y: y - NODE_H / 2, h: NODE_H });

export const nodes: ArchNode[] = [
  { id: "inv", label: "Investigator", sub: "fraud analyst", kind: "person", group: "Interface", rect: { x: 20, y: 50, w: 130, h: 52 },
    detail: "Works the flagged queue, reads the evidence and approves or rejects each recommendation." },
  { id: "ui", label: "Streamlit UI", sub: "5 pages · HTTP", kind: "ui", group: "Interface", rect: { x: 190, y: 50, w: 150, h: 52 },
    detail: "Five pages. Talks to the backend over HTTP with an API key only; it never touches the database or the models directly." },
  { id: "routes", label: "API routes", sub: "X-API-Key auth", kind: "api", group: "FastAPI · uvicorn :8000", rect: { x: 400, y: 50, w: 170, h: 52 },
    detail: "FastAPI with X-API-Key auth. Starts investigations as background tasks and answers 202 with an investigation id; also serves scoring, policy search and model versions." },
  { id: "service", label: "InvestigationService", sub: "start · resume · status", kind: "service", group: "FastAPI · uvicorn :8000", rect: { x: 600, y: 50, w: 180, h: 52 },
    detail: "Owns the investigation lifecycle: starts the graph, resumes it on the analyst's decision, and tracks status." },
  { id: "graph", label: "LangGraph StateGraph", sub: "agent.graph", kind: "graph", group: "FastAPI · uvicorn :8000", rect: { x: 600, y: 126, w: 180, h: 460 },
    detail: "Seven nodes in order. The run pauses at awaiting_approval and resumes from a SQLite checkpoint after the human decision." },
  { id: "scorer", label: "FraudScorer", sub: "GBM · SHAP", kind: "component", group: "FastAPI · uvicorn :8000", rect: { x: COMP_X, ...row(R.score), w: NODE_W },
    detail: "Loads the current model version and builds features with the same code used in training, so there is no training/serving skew. Returns probability, risk band and SHAP contributions." },
  { id: "retriever", label: "PolicyRetriever", sub: "vectors · BM25", kind: "component", group: "FastAPI · uvicorn :8000", rect: { x: COMP_X, ...row(R.retrieve), w: NODE_W },
    detail: "Embeds the query and searches policy_chunks by similarity; BM25 fallback when vector search finds nothing." },
  { id: "llm", label: "LLM provider", sub: "Ollama · template", kind: "component", group: "FastAPI · uvicorn :8000", rect: { x: COMP_X, ...row(R.narrate), w: NODE_W },
    detail: "Ollama llama3.2:3b on localhost, or a deterministic template provider when the model is unavailable." },
  { id: "report", label: "Report writer", sub: "Markdown", kind: "component", group: "FastAPI · uvicorn :8000", rect: { x: COMP_X, ...row(R.finalize), w: NODE_W },
    detail: "Renders each completed investigation as a Markdown report." },
  { id: "registry", label: "Model registry", sub: "models/vN", kind: "file", group: "Files", rect: { x: RUN_X, ...row(R.score), w: NODE_W },
    detail: "Versioned model artifacts with metrics.json and registry.json. A retrain promotes a new version." },
  { id: "nomic", label: "nomic-embed-text", sub: "embeddings", kind: "model", group: "Ollama · :11434", rect: { x: RUN_X, ...row(R.retrieve), w: NODE_W },
    detail: "Ollama embedding model for policy chunks and queries; a deterministic hashing embedder is the fallback." },
  { id: "llama", label: "llama3.2:3b", sub: "narratives", kind: "model", group: "Ollama · :11434", rect: { x: RUN_X, ...row(R.narrate), w: NODE_W },
    detail: "Local Ollama model that drafts investigation narratives." },
  { id: "reports", label: "reports/generated", sub: "*.md", kind: "file", group: "Files", rect: { x: RUN_X, ...row(R.finalize), w: NODE_W },
    detail: "The generated investigation reports." },
  { id: "s_tx", label: "transactions", sub: "app.db · scores", kind: "store", group: "SQLite · WAL", rect: { x: STORE_X, ...row(R.load), w: NODE_W },
    detail: "Validated transactions and their batch scores, in SQLite (WAL mode)." },
  { id: "s_chunks", label: "policy_chunks", sub: "app.db · vectors", kind: "store", group: "SQLite · WAL", rect: { x: STORE_X, ...row(R.retrieve), w: NODE_W },
    detail: "Chunked synthetic policy documents with their embeddings." },
  { id: "s_ckpt", label: "checkpoints.db", sub: "SqliteSaver", kind: "store", group: "SQLite · WAL", rect: { x: STORE_X, ...row(R.interrupt), w: NODE_W },
    detail: "LangGraph checkpoints, so an interrupted run resumes after the human decision." },
  { id: "s_audit", label: "audit_log", sub: "app.db · status", kind: "store", group: "SQLite · WAL", rect: { x: STORE_X, ...row(R.finalize), w: NODE_W },
    detail: "Investigation status, and every decision recorded in the audit log." },
  { id: "cli", label: "Offline CLI", sub: "fraudintel.cli", kind: "cli", group: "Offline CLI", rect: { x: 16, y: 112, w: 144, h: 244 },
    detail: "Offline scripts: generate → ingest (pydantic validation) → train → score-all, plus index-policies." },
];

export const chips: ArchChip[] = [
  { id: "s:load", parent: "graph", index: 1, label: "load_context", y: R.load, detail: "Loads the transaction and its account history from app.db." },
  { id: "s:score", parent: "graph", index: 2, label: "score_and_explain", y: R.score, detail: "Calls FraudScorer for probability, risk band and SHAP contributions." },
  { id: "s:retrieve", parent: "graph", index: 3, label: "retrieve_evidence", y: R.retrieve, detail: "Calls PolicyRetriever for policy passages with source ids." },
  { id: "s:narrate", parent: "graph", index: 4, label: "write_narrative", y: R.narrate, detail: "Drafts the case narrative through the LLM provider." },
  { id: "s:recommend", parent: "graph", index: 5, label: "recommend", y: R.recommend, detail: "Produces a recommended action with its rationale." },
  { id: "s:interrupt", parent: "graph", index: 6, label: "interrupt", y: R.interrupt, human: true, detail: "Pauses with status awaiting_approval. Nothing is recorded until a person decides." },
  { id: "s:finalize", parent: "graph", index: 7, label: "finalize", y: R.finalize, detail: "Records the decision in audit_log, renders the Markdown report and marks the investigation completed." },
  { id: "c:generate", parent: "cli", index: 1, label: "generate", y: 168, detail: "Writes a deterministic CSV of synthetic transactions with ground-truth labels." },
  { id: "c:ingest", parent: "cli", index: 2, label: "ingest · score-all", y: R.load, detail: "Validates each row with the Transaction model (invalid rows are rejected and counted), loads the rest, and batch-scores them." },
  { id: "c:train", parent: "cli", index: 3, label: "train", y: R.score, detail: "Time-based split, gradient-boosted trees, metrics; writes artifacts/models/vN and updates the registry." },
  { id: "c:index", parent: "cli", index: 4, label: "index-policies", y: R.retrieve, detail: "Chunks data/policies/*.md, embeds the chunks and stores them in policy_chunks." },
];

export const boundaries: ArchBoundary[] = [
  { id: "b-streamlit", label: "STREAMLIT · :8501", x: 178, y: 40, w: 174, h: 72 },
  { id: "b-fastapi", label: "FASTAPI · UVICORN :8000", x: 384, y: 40, w: 600, h: 560 },
  { id: "b-sqlite", label: "SQLITE · WAL", x: 178, y: 166, w: 174, h: 416 },
  { id: "b-ollama", label: "OLLAMA · :11434", x: 1018, y: 282, w: 174, h: 126, labelPos: "bottom" },
];

const CHIP_L = 612; // left edge of graph step chips
const CHIP_R = 768; // right edge
const CLI_R = 152;

export const edges: ArchEdge[] = [
  { id: "e:inv-ui", from: "inv", to: "ui", points: [[150, 76], [190, 76]] },
  { id: "e:ui-routes", from: "ui", to: "routes", points: [[340, 76], [400, 76]] },
  { id: "e:routes-service", from: "routes", to: "service", points: [[570, 76], [600, 76]] },
  { id: "e:service-graph", from: "service", to: "graph", points: [[690, 102], [690, 126]] },
  { id: "e:load-tx", from: "s:load", to: "s_tx", points: [[CHIP_L, R.load], [340, R.load]], label: "read", labelAt: [476, R.load] },
  { id: "e:retrieve-chunks", from: "s:retrieve", to: "s_chunks", points: [[CHIP_L, R.retrieve], [340, R.retrieve]], label: "vectors", labelAt: [476, R.retrieve] },
  { id: "e:interrupt-ckpt", from: "s:interrupt", to: "s_ckpt", points: [[CHIP_L, R.interrupt], [340, R.interrupt]], label: "checkpoint", labelAt: [476, R.interrupt] },
  { id: "e:finalize-audit", from: "s:finalize", to: "s_audit", points: [[CHIP_L, R.finalize], [340, R.finalize]], label: "audit_log", labelAt: [476, R.finalize] },
  { id: "e:score-scorer", from: "s:score", to: "scorer", points: [[CHIP_R, R.score], [COMP_X, R.score]] },
  { id: "e:retrieve-retriever", from: "s:retrieve", to: "retriever", points: [[CHIP_R, R.retrieve], [COMP_X, R.retrieve]] },
  { id: "e:narrate-llm", from: "s:narrate", to: "llm", points: [[CHIP_R, R.narrate], [COMP_X, R.narrate]] },
  { id: "e:finalize-report", from: "s:finalize", to: "report", points: [[CHIP_R, R.finalize], [COMP_X, R.finalize]] },
  { id: "e:scorer-registry", from: "scorer", to: "registry", points: [[COMP_X + NODE_W, R.score], [RUN_X, R.score]] },
  { id: "e:retriever-nomic", from: "retriever", to: "nomic", points: [[COMP_X + NODE_W, R.retrieve], [RUN_X, R.retrieve]] },
  { id: "e:llm-llama", from: "llm", to: "llama", points: [[COMP_X + NODE_W, R.narrate], [RUN_X, R.narrate]] },
  { id: "e:report-reports", from: "report", to: "reports", points: [[COMP_X + NODE_W, R.finalize], [RUN_X, R.finalize]] },
  { id: "e:ingest-tx", from: "c:ingest", to: "s_tx", points: [[CLI_R, R.load], [STORE_X, R.load]] },
  { id: "e:index-chunks", from: "c:index", to: "s_chunks", points: [[CLI_R, R.retrieve], [STORE_X, R.retrieve]] },
  {
    id: "e:train-registry",
    from: "c:train",
    to: "registry",
    // Offline training publishes model versions: routed around the whole system, so it crosses nothing.
    points: [[88, 356], [88, 632], [1206, 632], [1206, R.score], [RUN_X + NODE_W, R.score]],
    label: "train → model vN",
    labelAt: [640, 632],
  },
];

export const flows: Flow[] = [
  {
    id: "investigate",
    label: "Investigate a transaction",
    summary: "From a flagged transaction to a recommendation waiting for a person.",
    steps: [
      { text: "The investigator opens a flagged transaction in the Streamlit UI.", ids: ["inv", "ui", "e:inv-ui"] },
      { text: "The UI calls POST /investigations with the API key. The API answers 202 with an investigation id.", ids: ["ui", "routes", "e:ui-routes"] },
      { text: "InvestigationService starts the LangGraph run as a background task.", ids: ["routes", "service", "graph", "e:routes-service", "e:service-graph"] },
      { text: "load_context reads the transaction and its account history.", ids: ["s:load", "s_tx", "e:load-tx"] },
      { text: "score_and_explain: FraudScorer loads the current model version and returns probability, risk band and SHAP contributions.", ids: ["s:score", "scorer", "registry", "e:score-scorer", "e:scorer-registry"] },
      { text: "retrieve_evidence: PolicyRetriever embeds the query with nomic-embed-text and searches policy_chunks. BM25 takes over if vector search finds nothing.", ids: ["s:retrieve", "retriever", "nomic", "s_chunks", "e:retrieve-retriever", "e:retriever-nomic", "e:retrieve-chunks"] },
      { text: "write_narrative: the LLM provider drafts the narrative with llama3.2:3b, or a template if Ollama is unavailable.", ids: ["s:narrate", "llm", "llama", "e:narrate-llm", "e:llm-llama"] },
      { text: "recommend, then interrupt: the run is checkpointed and pauses at awaiting_approval.", ids: ["s:recommend", "s:interrupt", "s_ckpt", "e:interrupt-ckpt"] },
    ],
  },
  {
    id: "decide",
    label: "Approve or reject",
    summary: "The human decision resumes the paused run and closes the case.",
    steps: [
      { text: "The investigator approves or rejects the recommendation in the UI.", ids: ["inv", "ui", "e:inv-ui"] },
      { text: "The UI posts the decision to /investigations/{id}/decision.", ids: ["ui", "routes", "e:ui-routes"] },
      { text: "InvestigationService resumes the graph from its checkpoint.", ids: ["routes", "service", "graph", "s:interrupt", "s_ckpt", "e:routes-service", "e:service-graph", "e:interrupt-ckpt"] },
      { text: "finalize records the decision in audit_log and marks the investigation completed.", ids: ["s:finalize", "s_audit", "e:finalize-audit"] },
      { text: "The report writer renders the Markdown report.", ids: ["s:finalize", "report", "reports", "e:finalize-report", "e:report-reports"] },
    ],
  },
  {
    id: "train",
    label: "Train a model",
    summary: "Offline scripts produce the data and the model version the API serves.",
    steps: [
      { text: "generate writes synthetic transactions; ingest validates every row and loads the valid ones into app.db.", ids: ["cli", "c:generate", "c:ingest", "s_tx", "e:ingest-tx"] },
      { text: "train builds features with the same code used online, trains gradient-boosted trees on a time-based split and writes model vN to the registry.", ids: ["cli", "c:train", "registry", "e:train-registry"] },
      { text: "score-all batch-scores the ingested transactions to fill the flagged queue.", ids: ["c:ingest", "s_tx", "e:ingest-tx"] },
      { text: "At runtime, FraudScorer loads the current version from the registry.", ids: ["scorer", "registry", "e:scorer-registry"] },
    ],
  },
  {
    id: "index",
    label: "Index policies",
    summary: "Policy documents become the vectors that evidence is retrieved from.",
    steps: [
      { text: "index-policies chunks the synthetic policy documents.", ids: ["cli", "c:index"] },
      { text: "Each chunk is embedded with nomic-embed-text (or the hashing embedder) and stored in policy_chunks.", ids: ["c:index", "nomic", "s_chunks", "e:index-chunks"] },
      { text: "During retrieve_evidence, PolicyRetriever searches those vectors.", ids: ["s:retrieve", "retriever", "s_chunks", "e:retrieve-retriever", "e:retrieve-chunks"] },
    ],
  },
];

export const groupsOrder = ["Interface", "FastAPI · uvicorn :8000", "Ollama · :11434", "SQLite · WAL", "Files", "Offline CLI"];
