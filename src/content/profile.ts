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

/** Skills × roles. A 1 means the résumé names the skill in that role. Column order = matrixRoles. */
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
  source: string; // where the facts came from (not rendered)
};

export const projects: Project[] = [
  {
    id: "fraud",
    name: "Fraud intelligence platform",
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
    id: "support",
    name: "Customer-support AI assistant",
    kicker: "Version-aware retrieval · validated model output",
    status: "Runnable locally · no public demo",
    summary:
      "A support assistant that answers return-policy questions from versioned policy documents, cites the passage it used, asks for missing details, and says so when evidence is absent or conflicting.",
    how: [
      "Deterministic policy selection by purchase date, country and category; overlapping versions produce a conflict, not a guess.",
      "Optional local Qwen 2.5 (1.5B) extracts structured facts from the selected passage; the backend validates them before rendering.",
      "Model failures fall back to the verified passage. Clients cannot submit facts that override the backend.",
    ],
    evidence: [
      "61-test suite passing, including HTTP API tests",
    ],
    limits: "Fictional policy data. Not semantic RAG or general conversational support yet.",
    stack: ["Python", "Ollama", "Qwen 2.5", "HTTP API", "unittest"],
    repo: "https://github.com/Adharsha07/ai-engineering-experiments/tree/main/projects/customer-support-ai",
    source: "~/Documents/PROJECTS/projects/customer-support-ai/README.md",
  },
  {
    id: "shopping",
    name: "Evidence shopping assistant",
    kicker: "Answer from evidence · show disagreement",
    status: "Learning prototype · milestone 1",
    summary:
      "A browser prototype that answers \"will this shoe work for me?\" only from reviews that match the intended use, shows every source, and keeps manufacturer claims separate from customer evidence.",
    how: [
      "Exact product selection, so ambiguity cannot silently change which product is discussed.",
      "Reviews filtered by activity and ranked by closeness to the requested duration; sentiment never affects rank.",
      "Conflicting reviews are both shown; no reviews means no claim of comfort.",
    ],
    evidence: ["Runs with no model, API keys or network calls", "Automated evidence-behaviour checks included"],
    limits: "Tiny fictional dataset with manual labels. No free-text interpretation yet.",
    stack: ["JavaScript", "Node test runner", "HTML"],
    repo: "https://github.com/Adharsha07/ai-engineering-experiments/tree/main/projects/shopping-assistant",
    source: "~/Documents/PROJECTS/projects/shopping-assistant/README.md",
  },
];

/** Skills as listed in the résumé's Technical Skills table (condensed, same wording). */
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
