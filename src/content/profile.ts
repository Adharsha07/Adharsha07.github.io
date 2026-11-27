/**
 * Single source of verified content.
 * Experience + skills: ~/Downloads/resume_ai/resumes/Adharsha_Velen_AI.docx (user-designated source of truth).
 * Projects: each project's own README / docs (paths noted per project).
 * Do not add claims that are not traceable to one of those sources.
 */

export const profile = {
  name: "Adharsha Velen",
  role: "AI Engineer",
  lead: "AI engineer with 12+ years building agentic, generative and machine-learning systems across healthcare, finance, public sector and logistics.",
  email: "adharshavelengk@gmail.com",
  linkedin: "https://www.linkedin.com/in/adharsha-velen-kalyana-sundaram-1b4870434/",
  github: "https://github.com/Adharsha07",
  resumePdf: `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/Adharsha_Velen_Resume.pdf`,
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
};

export const stats = [
  { value: "12+", label: "years in IT" },
  { value: "5", label: "roles" },
  { value: "4", label: "industries" },
  { value: "3", label: "clouds: AWS, GCP, Azure" },
];

export type Role = {
  id: string;
  org: string;
  place: string;
  title: string;
  start: string; // display
  end: string;
  startY: number; // decimal year for plotting
  endY: number;
  current?: boolean;
  domain: string;
  highlights: string[];
  stack: string[];
};

export const roles: Role[] = [
  {
    id: "hca",
    org: "HCA Healthcare",
    place: "Nashville, TN",
    title: "AI Engineer (GenAI & Agentic AI)",
    start: "Jan 2025",
    end: "Present",
    startY: 2025,
    endY: 2026.9,
    current: true,
    domain: "Healthcare",
    highlights: [
      "Established RAG pipelines using Vertex AI embeddings and LangGraph orchestration with ChromaDB and sentence-transformer embeddings.",
      "Built LLM-powered chatbots and assistants with LangChain and Hugging Face Transformers, integrating Vertex AI and AWS Bedrock endpoints.",
      "Implemented LLM guardrails, safety filters and evaluation pipelines covering retrieval accuracy, grounding validation and response relevance.",
      "Deployed ML inference on GKE with autoscaling, provisioned GCP and AWS with Terraform, and shipped through Cloud Build and GitLab CI.",
    ],
    stack: ["LangGraph", "LangChain", "Vertex AI", "AWS Bedrock", "ChromaDB", "PyTorch", "FastAPI", "GKE", "Terraform"],
  },
  {
    id: "fiserv",
    org: "Fiserv",
    place: "Berkeley Heights, NJ",
    title: "AI/ML Developer",
    start: "Aug 2022",
    end: "Dec 2024",
    startY: 2022 + 7 / 12,
    endY: 2025,
    domain: "Financial services",
    highlights: [
      // The résumé's percentage results are held back until the user confirms them for public use (caseStudies.ts).
      "Architected an enterprise RAG platform with Python, LangChain and Amazon Bedrock for large-scale document intelligence.",
      "Implemented multi-agent systems orchestrating specialised LLM agents for classification, contextual reasoning and workflow automation.",
      "Built SageMaker anomaly-detection pipelines with real-time inference for fraud detection on enterprise transaction data.",
      "Built vector pipelines on pgvector and Pinecone, with LLM evaluation for retrieval accuracy, semantic similarity and relevance.",
    ],
    stack: ["LangChain", "Amazon Bedrock", "Pinecone", "pgvector", "SageMaker", "Kafka", "EKS", "Jenkins"],
  },
  {
    id: "lacounty",
    org: "LA County",
    place: "Los Angeles, CA",
    title: "Software Engineer (Data)",
    start: "Feb 2020",
    end: "Jul 2022",
    startY: 2020 + 1 / 12,
    endY: 2022 + 6 / 12,
    domain: "Public sector",
    highlights: [
      "Developed production FastAPI services with schema validation, caching and reusable components for county data access.",
      "Ran distributed processing on Azure Databricks, Synapse and Event Hubs, with metadata-driven ingestion and schema evolution.",
      "Deployed containerised services to AKS and App Service behind CI/CD quality gates and infrastructure as code.",
    ],
    stack: ["Python", "FastAPI", "PySpark", "Azure Databricks", "Synapse", "AKS", "Docker"],
  },
  {
    id: "ups",
    org: "UPS",
    place: "Atlanta, GA",
    title: "Full Stack Data Science Developer",
    start: "Sep 2017",
    end: "Jan 2020",
    startY: 2017 + 8 / 12,
    endY: 2020,
    domain: "Logistics",
    highlights: [
      "Developed package-volume forecasting models with regression and time-series techniques, evaluated by backtesting across regions.",
      "Built batch pipelines on S3, Glue, EMR and Redshift, and packaged models as Docker scoring services.",
      "Ran scheduled retraining with artifact versioning, and monitored forecast error, model stability and feature distributions.",
    ],
    stack: ["Python", "Spark", "Scikit-learn", "AWS Glue", "EMR", "Redshift", "Docker"],
  },
  {
    id: "apollo",
    org: "Apollo Hospitals",
    place: "India",
    title: "Analytics Engineer",
    start: "Jun 2014",
    end: "Jun 2017",
    startY: 2014 + 5 / 12,
    endY: 2017 + 5 / 12,
    domain: "Healthcare",
    highlights: [
      "Consolidated hospital billing, scheduling and administrative data with SQL Server, Azure SQL and Python.",
      "Scheduled pipelines through Azure Data Factory into Power BI reporting models.",
      "Implemented data-quality checks for completeness, duplicates, schema changes and reconciliation.",
    ],
    stack: ["SQL Server", "Azure SQL", "Azure Data Factory", "Python", "Power BI"],
  },
];

/** Skills × roles. A 1 means the resume names the skill in that role. Column order = matrixRoles. */
export const matrixRoles = ["apollo", "ups", "lacounty", "fiserv", "hca"] as const;
export const matrixRoleLabels: Record<(typeof matrixRoles)[number], string> = {
  apollo: "Apollo",
  ups: "UPS",
  lacounty: "LA County",
  fiserv: "Fiserv",
  hca: "HCA",
};

export const skillGroups: { group: string; rows: { skill: string; used: number[] }[] }[] = [
  {
    group: "Agentic & generative AI",
    rows: [
      { skill: "Agentic / multi-agent (LangGraph)", used: [0, 0, 0, 1, 1] },
      { skill: "RAG + vector databases", used: [0, 0, 0, 1, 1] },
      { skill: "LLM apps (Bedrock, Vertex AI)", used: [0, 0, 0, 1, 1] },
      { skill: "LLM evaluation & guardrails", used: [0, 0, 0, 1, 1] },
    ],
  },
  {
    group: "Machine learning",
    rows: [
      { skill: "Deep learning (PyTorch, TensorFlow)", used: [0, 0, 0, 1, 1] },
      { skill: "Forecasting & predictive ML", used: [0, 1, 0, 1, 1] },
    ],
  },
  {
    group: "Engineering & MLOps",
    rows: [
      { skill: "Python APIs & microservices", used: [0, 1, 1, 1, 1] },
      { skill: "Spark / PySpark", used: [0, 1, 1, 1, 1] },
      { skill: "Docker & Kubernetes", used: [0, 1, 1, 1, 1] },
      { skill: "CI/CD & infrastructure as code", used: [0, 0, 1, 1, 1] },
      { skill: "SQL & ETL", used: [1, 1, 1, 1, 1] },
    ],
  },
  {
    group: "Cloud",
    rows: [
      { skill: "AWS", used: [0, 1, 0, 1, 1] },
      { skill: "GCP", used: [0, 0, 0, 0, 1] },
      { skill: "Azure", used: [1, 0, 1, 0, 0] },
    ],
  },
  {
    group: "Analytics",
    rows: [{ skill: "BI dashboards", used: [1, 1, 0, 0, 0] }],
  },
];

export type Project = {
  id: string;
  name: string;
  kicker: string;
  status: string;
  summary: string;
  how: string[];
  evidence: string[];
  limits: string;
  stack: string[];
  repo?: string;
  /** Public live demo. */
  demo?: string;
  /** The repository exists but is private: say so instead of linking. */
  private?: boolean;
  /** One line that sells the project before it is opened. */
  hook: string;
  /** The skill the project shows off most. */
  mainSkill: string;
  /** A real screenshot of the running app (file in public/projects), when it has a dashboard. */
  shot?: { file: string; alt: string };
  source: string; // where the facts came from (not rendered)
};

export const projects: Project[] = [
  {
    id: "healthintel",
    name: "HealthIntel AI",
    hook: "Hospital capacity, a seven-day outlook and an approval step, all on synthetic data.",
    mainSkill: "Agentic workflows with LangGraph",
    shot: { file: "healthintel.webp", alt: "HealthIntel AI command center: facilities, occupied beds, staffed capacity, a seven-day demand chart and a capacity-pressure gauge, on synthetic data" },
    kicker: "Hospital operations · human approval",
    status: "Active MVP · public repo",
    summary:
      "A local-first decision-support demo for hospital operations: review capacity across synthetic hospitals, explore a seven-day outlook, ask an operations question, and send an advisory action to a person for approval. It is not a clinical tool.",
    how: [
      "A LangGraph supervisor runs capacity analysis over synthetic data, local policy retrieval with citation checks, an optional Ollama response step, and an advisory report with its workflow trace.",
      "Deterministic when no model is configured. The model may summarize evidence; it cannot invent data, skip approval or make clinical recommendations.",
      "Approvals and decisions go into a SQLite audit history. An offline importer normalizes public NHS England bed and workforce aggregates.",
      "React and TypeScript frontend, FastAPI backend, Docker Compose.",
    ],
    evidence: [
      "28 backend tests across the API, retrieval, the LangGraph workflow and the NHS data import",
      "CI on main passing: backend suite and frontend production build",
    ],
    limits:
      "Synthetic hospital data. Approvals accept an unverified reviewer name (no authentication), so it is a local demo, not a production approval system. An evaluation plan is written; no results are claimed until measured.",
    stack: ["Python", "FastAPI", "LangGraph", "React", "TypeScript", "Ollama", "SQLite", "Docker Compose", "GitHub Actions"],
    repo: "https://github.com/Adharsha07/healthintel-ai-agentic-operations",
    source: "github.com/Adharsha07/healthintel-ai-agentic-operations README, tests and CI runs (read with gh)",
  },
  {
    id: "northstar",
    name: "Northstar CareOps Intelligence",
    hook: "Care-operations dashboards where every number comes from a deterministic workflow.",
    mainSkill: "Bounded AI workflows for healthcare operations",
    shot: { file: "northstar.webp", alt: "Northstar CareOps overview dashboard: bed occupancy, ED median wait, OR utilization, staffing coverage, a capacity outlook chart and operational signals, on synthetic data" },
    kicker: "Bounded workflow · public benchmarks",
    status: "Prototype · private repo",
    summary:
      "A care-operations prototype with Operating Teams and Status Team dashboards, backed by a bounded workflow that states its evidence and assumptions before anything reaches human review.",
    how: [
      "Scope check, plan, retrieve, deterministic analysis and forecast, evidence and assumptions, compliance check, then human review.",
      "Public CMS mode benchmarks 6,109 normalized records from the 2024 Hospital Provider Cost Report; synthetic mode drives the dashboards.",
      "Deterministic workflows compute every factual value. The optional local Ollama brief stays a draft.",
    ],
    evidence: [
      "21 Node tests and a Playwright browser-flow check (saved work, Markdown export, public CMS comparison) in the repo; not re-run for this site",
    ],
    limits: "No authentication, live integrations, server-side audit store or hosted deployment. No patient records.",
    stack: ["React", "TypeScript", "Vite", "Ollama", "Playwright", "CMS public data"],
    private: true,
    source: "Private repo Adharsha07/northstar-careops-intelligence README (read with gh); tests not run locally",
  },
  {
    id: "fraud",
    name: "Fraud intelligence platform",
    hook: "An investigation agent that stops for a human decision before anything is recorded.",
    mainSkill: "Agentic investigation with explainable ML",
    kicker: "Agentic investigation · human approval",
    status: "In progress · not yet public",
    summary:
      "An investigation agent for fraud analysts: it scores a transaction, explains the score, retrieves policy evidence, drafts a narrative and recommendation, then stops for a human decision before anything is recorded.",
    how: [
      "LangGraph state graph with SQLite checkpoints; the run interrupts at awaiting_approval and resumes on the analyst's decision.",
      "Gradient-boosted risk model with SHAP contributions, using the same feature code online and offline to avoid training/serving skew.",
      "Policy retrieval over synthetic documents with local embeddings, falling back to BM25 when vector search returns nothing.",
      "FastAPI backend with API-key auth, a Streamlit UI that only talks HTTP, and an audit log of every decision.",
    ],
    evidence: [
      "469 automated tests passing at the latest checkpoint commit",
      "AWS deployment designed in Terraform, intentionally never applied ($0 budget)",
    ],
    limits: "Synthetic data only. Code-review fixes are still in progress.",
    stack: ["Python", "LangGraph", "FastAPI", "Ollama", "SHAP", "Streamlit", "SQLite"],
    source: "~/Documents/fraud-intelligence-platform/docs/ARCHITECTURE.md, docs/TASKS.md, git log",
  },
  {
    id: "sentinel",
    name: "Sentinel Fraud Intelligence",
    hook: "Every fraud risk score shows the reasons that produced it.",
    mainSkill: "Explainable risk scoring",
    shot: { file: "sentinel.webp", alt: "Sentinel fraud review workbench: a heuristic review queue, high-risk count, 2,165 sample transactions and a transaction table ranked by explainable risk score" },
    kicker: "Explainable triage · cited drafts",
    status: "Live demo · public repo",
    summary:
      "A browser workbench for fraud triage. Every risk score lists the reasons that produced it, and the draft cites the policy excerpts it relied on.",
    how: [
      "The score adds weighted points for amount against the prior median, one-hour velocity, shared devices, cross-border activity and prior disputes, and shows each contributing reason.",
      "Policy excerpts are matched by signal tags; the draft cites their source IDs.",
      "Runs on 2,165 transactions from a public-domain (CC0) synthetic dataset. Dispute outcomes are kept out of the score.",
      "A production path on AWS is documented: MSK or Kinesis, SageMaker, Bedrock with OpenSearch, and Step Functions with approval gates.",
    ],
    evidence: ["Live on GitHub Pages", "7 dependency-free Node tests run in CI on every push; latest run passing"],
    limits: "The score is a hand-written heuristic, not a trained model. Policies are fictional, and nothing takes payment action.",
    stack: ["JavaScript", "HTML/CSS", "Node test runner", "GitHub Actions", "GitHub Pages"],
    repo: "https://github.com/Adharsha07/sentinel-fraud-intelligence",
    demo: "https://adharsha07.github.io/sentinel-fraud-intelligence/",
    source: "github.com/Adharsha07/sentinel-fraud-intelligence README, tests and CI runs (read with gh)",
  },
  {
    id: "support",
    name: "Customer-support AI assistant",
    hook: "Return-policy answers that cite the exact policy version, or ask for what is missing.",
    mainSkill: "Grounded LLM answers with validated output",
    kicker: "Version-aware policy answers · validated model output",
    status: "Runnable locally · Docker · public repo",
    summary:
      "A support assistant that answers return-policy questions from versioned policy documents, cites the passage it used, asks for missing details, and says so when evidence is absent or conflicting.",
    how: [
      "Customer accounts with PBKDF2 password hashing and expiring bearer sessions; order lookup in SQLite is scoped to the signed-in customer.",
      "Deterministic policy selection by purchase date, country and category; overlapping versions produce a conflict, not a guess. Answers cite the policy version.",
      "Optional local Qwen 2.5 (1.5B) extracts structured facts; the backend validates them, and model failures fall back to the verified passage.",
      "Tickets are persisted and only support agents can resolve them. Runs in Docker.",
    ],
    evidence: [
      "77 automated tests passing (run locally for this site)",
    ],
    limits:
      "Fictional customers, orders and policies. The policy engine is deliberately bounded: it does not promise refund approval or invent an exact deadline.",
    stack: ["Python", "SQLite", "Ollama", "Qwen 2.5", "Docker", "unittest"],
    repo: "https://github.com/Adharsha07/customer-support-ai",
    source: "github.com/Adharsha07/customer-support-ai README; test suite run locally (70 + 7 OK)",
  },
  {
    id: "shopping",
    name: "Evidence shopping assistant",
    hook: 'Answers "will this shoe work for me?" only from reviews that match the intended use.',
    mainSkill: "Evidence-grounded answers",
    shot: { file: "shopping.webp", alt: "Evidence shopping lab: a question form with product, activity and duration, and an evidence panel showing conflicting experiences and a separate manufacturer claim" },
    kicker: "Answer from evidence · show disagreement",
    status: "Learning prototype · live demo",
    summary:
      "A browser prototype that answers \"will this shoe work for me?\" only from reviews that match the intended use, shows every source, and keeps manufacturer claims separate from customer evidence.",
    how: [
      "Exact product selection, so ambiguity cannot silently change which product is discussed.",
      "Reviews filtered by activity and ranked by closeness to the requested duration; sentiment never affects rank.",
      "Conflicting reviews are both shown; no reviews means no claim of comfort.",
    ],
    evidence: [
      "Live on GitHub Pages",
      "9 evidence-behaviour tests passing (run locally for this site)",
      "Runs with no model, API keys or network calls",
    ],
    limits: "Tiny fictional dataset with manual labels. No free-text interpretation yet.",
    stack: ["JavaScript", "Node test runner", "HTML"],
    repo: "https://github.com/Adharsha07/evidence-shopping-assistant",
    demo: "https://adharsha07.github.io/evidence-shopping-assistant/",
    source: "github.com/Adharsha07/evidence-shopping-assistant README; node --test run locally (9 pass)",
  },
];

/** Skills as listed in the resume's Technical Skills table (condensed, same wording). */
export const resumeSkills: { group: string; items: string }[] = [
  { group: "Generative AI & LLM", items: "Hugging Face Transformers, OpenAI APIs, LangChain, RAG, vector embeddings, prompt engineering, LLM evaluation pipelines, semantic search, agentic AI workflows, Vertex AI Agent Builder, Vertex AI Search" },
  { group: "Machine learning & NLP", items: "Scikit-learn, TensorFlow, PyTorch, Keras, XGBoost, LightGBM, CatBoost, spaCy, BERT, CNN, RNN, LSTM, NER, text classification" },
  { group: "Programming & backend", items: "Python, SQL, Pandas, NumPy, FastAPI, Flask, Django, REST APIs, microservices, asynchronous processing" },
  { group: "Data engineering", items: "PySpark, Apache Spark, Spark SQL, Kafka, Apache Beam, ETL/ELT, batch and streaming pipelines, schema validation, data quality" },
  { group: "Cloud", items: "AWS: Bedrock, SageMaker, S3, Lambda, Glue, EMR, Redshift · GCP: Vertex AI, BigQuery, Dataproc, Dataflow · Azure: Data Factory, Databricks, Synapse, Blob Storage, Event Hubs" },
  { group: "MLOps & DevOps", items: "Docker, Kubernetes (EKS, GKE, AKS), Terraform, MLflow, Jenkins, GitHub Actions, GitLab CI, Cloud Build, model deployment and monitoring" },
  { group: "Databases & vector stores", items: "PostgreSQL, SQL Server, MySQL, Azure SQL, Snowflake, Cosmos DB, Redis, ChromaDB, Pinecone, pgvector, FAISS" },
  { group: "Testing & observability", items: "PyTest, unit and integration testing, Prometheus, Grafana, ELK Stack, CloudWatch, Power BI, Tableau" },
];
