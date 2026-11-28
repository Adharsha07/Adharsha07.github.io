/**
 * Professional-experience case studies (one page each under /experience/<slug>/).
 *
 * Sources, in order of authority:
 * 1. The latest résumé, ~/Downloads/resume_ai/resumes/Adharsha_Velen_AI.docx: technologies, responsibilities, dates.
 * 2. The user's supplied case-study text (2026-11-27), written from the résumé.
 * 3. The Vendor Scripts document, for business context and workflows only.
 *
 * Where the Vendor Scripts conflict with the résumé, the résumé wins and the architectures are not combined:
 * HCA uses Vertex AI / Bedrock / ChromaDB / GKE / EKS (not Azure OpenAI, Azure AI Search or AKS); LA County uses Azure
 * (not GCP); Fiserv's title is "AI/ML Developer". Nothing personal from the Vendor Scripts (date of birth, phone,
 * immigration details) is used anywhere.
 *
 * Architecture diagrams are conceptual interpretations of these documents, not production blueprints.
 * By the user's instruction, no percentages or performance metrics are published anywhere on the site.
 */

export type CaseSlug = "hca" | "fiserv" | "la-county" | "ups" | "apollo";
export type SceneId = "neural" | "risk" | "cloud" | "logistics" | "analytics";
export type DemoId = "rag" | "fraud" | "pipeline" | "forecast" | "dashboard";

export type ArchNode = {
  id: string;
  label: string;
  kind: "source" | "process" | "store" | "ai" | "guard" | "serve" | "consumer";
  tech: string[];
  /** What the component does. */
  does: string;
  /** How it contributes to the business solution. */
  why: string;
  /** Grid position for the wide layout (columns flow left to right). */
  col: number;
  row: number;
};
export type ArchEdge = { from: string; to: string; label?: string };

export type CaseStudy = {
  slug: CaseSlug;
  roleId: string; // matches roles[].id in profile.ts
  index: string;
  company: string;
  title: string;
  role: string;
  dates: string;
  industry: string;
  focus: string;
  cloud: string;
  /** One line for the hero, under the title. */
  lead: string;
  /** The Experience card: its title and the key technologies it shows. */
  card: { title: string; tech: string[] };
  scene: SceneId;
  palette: { name: string; a: string; b: string };
  overview: string[];
  challenge: string[];
  solution: string[];
  architecture: {
    caption: string;
    nodes: ArchNode[];
    edges: ArchEdge[];
    /** Flow the "Trace a request" control walks through, in order. */
    trace: string[];
    foundation: string;
  };
  contributions: { area: string; impl: string }[];
  challenges: { title: string; detail: string }[];
  impact: { text: string[] };
  stack: { group: string; items: string[] }[];
  demo: { id: DemoId; title: string; intro: string };
};

export const caseStudies: CaseStudy[] = [
  {
    slug: "hca",
    roleId: "hca",
    index: "01",
    company: "HCA Healthcare",
    title: "Enterprise Healthcare AI & Agentic Intelligence Platform",
    role: "AI Engineer — GenAI & Agentic AI",
    dates: "January 2025 – Present",
    industry: "Healthcare",
    focus: "Generative AI, Agentic AI, RAG, multi-cloud AI",
    cloud: "Google Cloud Platform & AWS",
    lead: "Turning distributed healthcare knowledge into grounded, source-attributed answers and controlled AI-assisted workflows across GCP and AWS.",
    card: { title: "Enterprise Agentic Intelligence", tech: ["LangGraph", "Vertex AI", "Amazon Bedrock", "ChromaDB"] },
    scene: "neural",
    palette: { name: "violet and cyan", a: "#9d7bff", b: "#46e3ff" },
    overview: [
      "Enterprise-grade healthcare AI that combines intelligent document retrieval, large language models, agentic workflows, predictive analytics and scalable cloud infrastructure.",
      "The platform turns distributed healthcare information into contextual intelligence, so clinical and operational teams can find relevant knowledge, analyse documents and run controlled, AI-assisted workflows.",
    ],
    challenge: [
      "Healthcare organisations hold large volumes of structured and unstructured information across clinical APIs, enterprise databases, research documents, policies and operational systems.",
      "Teams need the right policy, procedure or research passage quickly, and an AI answer is only useful when it can be traced to its source. Traditional retrieval struggles with fragmented data, context and the growing complexity of enterprise healthcare operations.",
    ],
    solution: [
      "A multi-cloud AI platform that combines distributed healthcare data processing, semantic retrieval, LLM-powered applications, agent orchestration and production model serving.",
      "Vertex AI and Amazon Bedrock provide the models; LangChain and LangGraph coordinate retrieval, tools and multi-step reasoning; ChromaDB holds the vector knowledge index. Every answer passes grounding validation and safety filters before it reaches a user, and designated actions wait for a person's approval.",
    ],
    architecture: {
      caption: "From distributed healthcare sources to grounded, governed AI assistance.",
      nodes: [
        { id: "src", label: "Healthcare sources", kind: "source", tech: ["Clinical APIs", "Enterprise databases", "Streaming systems"], does: "Clinical APIs, enterprise databases and streaming systems feed the platform.", why: "Brings fragmented knowledge into one governed path instead of team-by-team lookups.", col: 0, row: 1 },
        { id: "proc", label: "Distributed processing", kind: "process", tech: ["Dataflow", "Dataproc", "PySpark", "Spark SQL", "AWS EMR"], does: "Cleanses, normalises and transforms large medical datasets on GCP and AWS.", why: "Gives every downstream model and index the same validated inputs.", col: 1, row: 1 },
        { id: "lake", label: "Hybrid data lake", kind: "store", tech: ["BigQuery", "Snowflake", "Cloud Storage", "Amazon S3"], does: "ELT foundations with schema governance for reporting and feature engineering.", why: "One reliable data foundation shared by analytics and machine learning.", col: 2, row: 0 },
        { id: "index", label: "Knowledge index", kind: "store", tech: ["Vertex AI embeddings", "Sentence transformers", "ChromaDB"], does: "Embeds documents and serves semantic retrieval over the knowledge base.", why: "Lets people ask in their own words and still reach the right passage.", col: 2, row: 2 },
        { id: "ml", label: "Predictive & NLP models", kind: "ai", tech: ["PyTorch", "TensorFlow", "NER", "Text classification"], does: "Deep learning and transformer NLP extract structure and predict from text and data.", why: "Automates document analysis that used to be manual.", col: 3, row: 0 },
        { id: "agents", label: "Agent orchestration", kind: "ai", tech: ["LangGraph", "LangChain", "Tool calling"], does: "Plans multi-step work, calls retrieval and tools, and keeps workflow state.", why: "Turns a question into a controlled, auditable sequence of steps.", col: 3, row: 2 },
        { id: "llm", label: "LLM endpoints", kind: "ai", tech: ["Vertex AI", "Amazon Bedrock", "Hugging Face"], does: "Generates responses from retrieved context through managed model endpoints.", why: "Multi-cloud model access without rewriting the application.", col: 4, row: 2 },
        { id: "guard", label: "Guardrails & evaluation", kind: "guard", tech: ["Grounding validation", "Safety filters", "Retrieval accuracy", "Response relevance"], does: "Checks each answer against its sources and filters unsafe output before it leaves.", why: "Reduces hallucinations so answers can be trusted in a healthcare setting.", col: 5, row: 1 },
        { id: "serve", label: "AI services", kind: "serve", tech: ["FastAPI", "Flask", "Django", "GKE", "EKS"], does: "REST services and containerised inference with autoscaling on GKE and EKS.", why: "Scalable, consistent serving across both clouds.", col: 6, row: 1 },
        { id: "users", label: "Assistants & analytics apps", kind: "consumer", tech: ["Chat assistants", "Document search", "Human approval"], does: "Clinical and operational teams use assistants and document search; designated actions wait for approval.", why: "Knowledge discovery and document analysis inside existing workflows.", col: 7, row: 1 },
      ],
      edges: [
        { from: "src", to: "proc" },
        { from: "proc", to: "lake" },
        { from: "proc", to: "index", label: "chunks" },
        { from: "lake", to: "ml" },
        { from: "index", to: "agents", label: "retrieve" },
        { from: "agents", to: "llm" },
        { from: "ml", to: "guard" },
        { from: "llm", to: "guard" },
        { from: "guard", to: "serve" },
        { from: "serve", to: "users" },
      ],
      trace: ["src", "proc", "index", "agents", "llm", "guard", "serve", "users"],
      foundation: "Across both clouds: Terraform, Docker with Artifact Registry and ECR, Cloud Build and GitLab CI, and monitoring through Prometheus, Grafana, Cloud Monitoring and CloudWatch.",
    },
    contributions: [
      { area: "Multi-cloud architecture", impl: "GCP and AWS-integrated AI infrastructure, with S3 and SageMaker endpoints alongside Vertex AI" },
      { area: "Healthcare data ingestion", impl: "Clinical APIs, enterprise databases and streaming systems into Cloud Storage and BigQuery" },
      { area: "Distributed processing", impl: "Dataflow, Dataproc, PySpark, Spark SQL and AWS EMR" },
      { area: "Data lake architecture", impl: "BigQuery, Snowflake, Cloud Storage and S3 with ELT pipelines" },
      { area: "RAG engineering", impl: "Vertex AI embeddings, sentence transformers and ChromaDB" },
      { area: "Agentic AI", impl: "LangChain and LangGraph workflow orchestration with tool calling" },
      { area: "LLM applications", impl: "Assistants and document search on Vertex AI, Amazon Bedrock and Hugging Face" },
      { area: "Deep learning", impl: "PyTorch and TensorFlow: ANN, CNN and RNN architectures" },
      { area: "NLP", impl: "Transformer-based named entity recognition and text classification" },
      { area: "AI evaluation", impl: "Grounding validation, retrieval accuracy and response relevance scoring" },
      { area: "Backend engineering", impl: "FastAPI, Flask, Django and REST APIs" },
      { area: "Infrastructure", impl: "Terraform, Docker, GKE and EKS" },
      { area: "Observability", impl: "Prometheus, Grafana, Cloud Monitoring and CloudWatch" },
    ],
    challenges: [
      { title: "Reliable retrieval", detail: "Keeping retrieval dependable across distributed healthcare knowledge sources." },
      { title: "Quality versus speed", detail: "Balancing LLM response quality against inference performance." },
      { title: "Hallucinations", detail: "Reducing them through grounding validation and safety filters." },
      { title: "Two clouds, one standard", detail: "Standardising deployments across GCP and AWS environments." },
      { title: "Data quality at scale", detail: "Keeping data consistent across distributed processing pipelines." },
      { title: "Scalable inference", detail: "Serving models through containerised microservices with autoscaling." },
    ],
    impact: {
      text: [
        "The platform supports intelligent healthcare knowledge discovery, automated document analysis, contextual AI assistance and maintainable enterprise AI workflows, on infrastructure that runs the same way across GCP and AWS.",
      ],
    },
    stack: [
      { group: "Generative AI", items: ["LangChain", "LangGraph", "Vertex AI", "Amazon Bedrock", "RAG", "Hugging Face", "ChromaDB"] },
      { group: "Machine learning", items: ["PyTorch", "TensorFlow", "Scikit-learn", "NLP", "Transformers"] },
      { group: "Data engineering", items: ["PySpark", "Spark SQL", "BigQuery", "Snowflake", "Dataflow", "Dataproc", "AWS EMR"] },
      { group: "Platform engineering", items: ["FastAPI", "Docker", "Kubernetes", "Terraform", "GKE", "EKS"] },
      { group: "Observability", items: ["Prometheus", "Grafana", "Google Cloud Monitoring", "AWS CloudWatch"] },
    ],
    demo: {
      id: "rag",
      title: "Agentic RAG workflow",
      intro: "Ask the assistant a question about a fictional hospital's internal policies. Watch it plan, retrieve with access control, check every sentence against its sources, filter, and stop for approval before taking an action.",
    },
  },
  {
    slug: "fiserv",
    roleId: "fiserv",
    index: "02",
    company: "Fiserv",
    title: "Enterprise Financial AI, Fraud Detection & Risk Intelligence Platform",
    role: "AI/ML Developer",
    dates: "August 2022 – December 2024",
    industry: "Financial services & FinTech",
    focus: "Fraud detection, machine learning, RAG, MLOps",
    cloud: "AWS",
    lead: "Scoring transaction risk within processing time limits, and giving analysts document intelligence to investigate what the models flag.",
    card: { title: "Financial AI and Risk Intelligence", tech: ["XGBoost", "SageMaker", "Amazon Bedrock", "Kafka"] },
    scene: "risk",
    palette: { name: "amber and electric blue", a: "#ffb547", b: "#3d8bff" },
    overview: [
      "Enterprise financial intelligence that combines machine-learning fraud detection, transaction risk scoring, anomaly detection and LLM-powered document intelligence.",
      "Predictive scoring and contextual knowledge retrieval work side by side: financial operations teams see which activity looks suspicious, and analysts get fast access to the documentation they need to investigate it.",
    ],
    challenge: [
      "Suspicious transactions have to be identified within transaction-processing time limits, while balancing detection sensitivity against false positives and the investigation workload they create.",
      "Analysts also need efficient access to distributed enterprise knowledge and financial documentation to make informed decisions during investigations.",
    ],
    solution: [
      "Two complementary capabilities. Predictive risk intelligence: models analyse transaction behaviour, historical patterns and anomalous activity to produce fraud and risk scores, served through model endpoints.",
      "Generative AI intelligence: enterprise RAG and multi-agent applications on Amazon Bedrock, LangChain, pgvector and Pinecone support semantic search, document summarisation and workflow automation. Thresholds were tuned with business teams by reviewing false positives and false negatives.",
    ],
    architecture: {
      caption: "A real-time scoring lane and a document-intelligence lane on one AWS platform.",
      nodes: [
        { id: "txn", label: "Transaction streams", kind: "source", tech: ["Kafka", "REST APIs"], does: "Transaction events and enterprise sources arrive as streams and API calls.", why: "Scores can be produced while a transaction is still in flight.", col: 0, row: 0 },
        { id: "ingest", label: "Event-driven ingestion", kind: "process", tech: ["AWS Lambda", "Amazon S3", "Schema validation"], does: "Event-driven microservices validate and land data in the S3 data lake.", why: "Reliable, replayable inputs for both training and scoring.", col: 1, row: 0 },
        { id: "features", label: "Feature engineering", kind: "process", tech: ["PySpark", "Spark SQL", "PostgreSQL"], does: "Builds velocity, behavioural and anomaly features with leakage checks.", why: "The same features in training and production, so scores stay consistent.", col: 2, row: 0 },
        { id: "models", label: "Fraud models", kind: "ai", tech: ["XGBoost", "LightGBM", "Random Forest", "Scikit-learn", "PyTorch", "TensorFlow"], does: "Trains and compares models on imbalanced data with calibration and threshold tuning.", why: "Catches more fraud without flooding investigators with false alarms.", col: 3, row: 0 },
        { id: "score", label: "Scoring endpoints", kind: "serve", tech: ["SageMaker", "Amazon EKS", "Docker", "ECR"], does: "Low-latency inference behind autoscaled endpoints.", why: "Risk scores arrive within processing time limits.", col: 4, row: 0 },
        { id: "decide", label: "Risk decisions & investigations", kind: "consumer", tech: ["Risk scores", "Investigation queue"], does: "Downstream workflows act on scores and prioritise investigations.", why: "Analysts spend time on the riskiest activity first.", col: 5, row: 1 },
        { id: "docs", label: "Enterprise documents", kind: "source", tech: ["Financial documentation", "Internal knowledge"], does: "Policies and financial documentation analysts need during investigations.", why: "The context behind a flag, without hunting across systems.", col: 0, row: 2 },
        { id: "vectors", label: "Vector retrieval", kind: "store", tech: ["Pinecone", "pgvector", "Embeddings"], does: "Embeds documents for semantic and contextual similarity search.", why: "Finds relevant documentation by meaning, not keywords.", col: 2, row: 2 },
        { id: "rag", label: "RAG & multi-agent apps", kind: "ai", tech: ["LangChain", "Amazon Bedrock", "Claude", "Titan", "AI21", "Cohere"], does: "Summarises, classifies and answers with retrieved context; agents coordinate tasks.", why: "Document intelligence that speeds up analyst work.", col: 3, row: 2 },
        { id: "eval", label: "Evaluation & MLOps", kind: "guard", tech: ["MLflow", "A/B testing", "Retrieval accuracy", "Drift monitoring"], does: "Tracks experiments, validates offline, A/B tests and watches for drift.", why: "Controlled releases and early warning when behaviour changes.", col: 4, row: 2 },
      ],
      edges: [
        { from: "txn", to: "ingest" },
        { from: "ingest", to: "features" },
        { from: "features", to: "models", label: "train" },
        { from: "models", to: "score", label: "deploy" },
        { from: "score", to: "decide", label: "risk score" },
        { from: "docs", to: "vectors" },
        { from: "vectors", to: "rag", label: "retrieve" },
        { from: "rag", to: "eval" },
        { from: "eval", to: "decide", label: "analyst assist" },
        { from: "models", to: "eval" },
      ],
      trace: ["txn", "ingest", "features", "models", "score", "decide"],
      foundation: "Shared platform: CI/CD with Jenkins and GitLab, Docker images in ECR, EKS with autoscaling, model versioning in MLflow and SageMaker, and monitoring through CloudWatch, Prometheus and the ELK Stack.",
    },
    contributions: [
      { area: "Event-driven architecture", impl: "Kafka, AWS Lambda, S3 and microservices" },
      { area: "Data engineering", impl: "PySpark, Spark SQL and transaction processing" },
      { area: "Feature engineering", impl: "Transaction velocity, behavioural patterns and anomaly indicators" },
      { area: "Fraud modelling", impl: "XGBoost, LightGBM, Random Forest and Scikit-learn" },
      { area: "Deep learning", impl: "PyTorch and TensorFlow" },
      { area: "Enterprise RAG", impl: "Amazon Bedrock, LangChain and vector retrieval" },
      { area: "Vector databases", impl: "Pinecone and pgvector" },
      { area: "LLM integration", impl: "Claude, Titan, AI21 and Cohere" },
      { area: "Agentic workflows", impl: "Classification, contextual reasoning and task coordination" },
      { area: "Model evaluation", impl: "Offline validation, A/B testing and threshold optimisation" },
      { area: "MLOps", impl: "SageMaker, MLflow, model versioning and CI/CD" },
      { area: "Deployment", impl: "Docker, Amazon ECR and EKS" },
      { area: "Observability", impl: "CloudWatch, Prometheus and the ELK Stack" },
    ],
    challenges: [
      { title: "Imbalanced data", detail: "Fraud is rare, so models must learn from heavily imbalanced datasets." },
      { title: "Accuracy versus workload", detail: "Balancing detection accuracy against false-positive investigations." },
      { title: "Latency", detail: "Keeping model inference fast enough for transaction decisions." },
      { title: "Feature leakage", detail: "Preventing leakage and inconsistent scoring between training and production." },
      { title: "Retrieval relevance", detail: "Improving semantic retrieval and the relevance of LLM responses." },
      { title: "Drift", detail: "Detecting model drift as transaction behaviour changes." },
    ],
    impact: {
      text: [
        "Dependable risk scoring that supports timely transaction decisions and prioritised investigations, alongside document intelligence that shortens the path from a flag to an informed decision.",
      ],
    },
    stack: [
      { group: "AI & ML", items: ["Python", "XGBoost", "LightGBM", "Scikit-learn", "PyTorch", "TensorFlow", "SHAP"] },
      { group: "Generative AI", items: ["Amazon Bedrock", "Claude", "Titan", "LangChain", "Pinecone", "pgvector", "RAG"] },
      { group: "Data engineering", items: ["Kafka", "PySpark", "Spark SQL", "PostgreSQL", "Amazon S3"] },
      { group: "MLOps", items: ["SageMaker", "MLflow", "Docker", "EKS", "Jenkins", "GitLab CI"] },
      { group: "Monitoring", items: ["CloudWatch", "Prometheus", "ELK Stack"] },
    ],
    demo: {
      id: "fraud",
      title: "Fraud detection & risk scoring",
      intro: "A stream of synthetic card transactions is scored as it arrives. Move the decision threshold and see the trade-off the business has to choose: fraud caught against investigations created.",
    },
  },
  {
    slug: "la-county",
    roleId: "lacounty",
    index: "03",
    company: "Los Angeles County",
    title: "Cloud-Native Public Service Data & API Integration Platform",
    role: "Software Engineer — Data",
    dates: "February 2020 – July 2022",
    industry: "Government & public sector",
    focus: "Data engineering, APIs, distributed systems",
    cloud: "Microsoft Azure",
    lead: "Consolidating county operational data into validated, application-ready services behind governed, secure APIs.",
    card: { title: "Cloud Data Intelligence", tech: ["Azure Databricks", "PySpark", "FastAPI", "AKS"] },
    scene: "cloud",
    palette: { name: "blue", a: "#4f8cff", b: "#7cc4ff" },
    overview: [
      "A cloud-native data integration and backend platform that consolidates distributed county operational information into validated, reusable and application-ready data services.",
      "Departmental sources, distributed processing pipelines, analytical storage and secure APIs connect so that public-sector applications and reporting can rely on the same consistent data.",
    ],
    challenge: [
      "County departments run independent information systems with different schemas, formats, access requirements and integration patterns.",
      "The work was to standardise data processing and service delivery while keeping data quality, security, scalability and operational reliability intact, for internal integrations and public-facing service channels alike.",
    ],
    solution: [
      "Metadata-driven ETL pipelines in Python, PySpark, Azure Databricks and SQL, with Azure Event Hubs for event-driven ingestion and Blob Storage and Synapse Analytics for storage and analysis.",
      "FastAPI microservices expose validated operational data through governed REST contracts, deployed to AKS and App Service with managed identities, RBAC, health checks and autoscaling.",
    ],
    architecture: {
      caption: "Separate ingestion, processing, storage and APIs, each with its own controls.",
      nodes: [
        { id: "depts", label: "Departmental systems", kind: "source", tech: ["County operational systems"], does: "Independent systems with their own schemas and formats.", why: "The starting point every integration has to reconcile.", col: 0, row: 1 },
        { id: "hubs", label: "Event ingestion", kind: "process", tech: ["Azure Event Hubs"], does: "Event-driven ingestion for near-real-time data movement.", why: "Changes reach downstream services without batch delays.", col: 1, row: 0 },
        { id: "meta", label: "Metadata-driven ingestion", kind: "process", tech: ["Configurable mappings", "Schema evolution"], does: "New sources enter existing pipelines through configuration, not new code.", why: "Onboarding a dataset stops being a project of its own.", col: 1, row: 2 },
        { id: "spark", label: "Distributed processing", kind: "process", tech: ["Azure Databricks", "PySpark", "Spark SQL"], does: "Standardises and transforms operational datasets at scale.", why: "Consistent inputs for reporting and APIs across departments.", col: 2, row: 1 },
        { id: "dq", label: "Data quality gate", kind: "guard", tech: ["Schema checks", "Reconciliation", "Referential consistency"], does: "Validates pipeline output before anything reaches reporting or APIs.", why: "Downstream systems only see data that passed the checks.", col: 3, row: 1 },
        { id: "store", label: "Analytical storage", kind: "store", tech: ["Azure Synapse Analytics", "Azure Blob Storage"], does: "Curated, queryable storage for analytics and services.", why: "One trusted copy instead of departmental extracts.", col: 4, row: 1 },
        { id: "api", label: "FastAPI services", kind: "serve", tech: ["FastAPI", "REST contracts", "Caching", "Async processing"], does: "Governed REST contracts with validation, exception handling and caching.", why: "Applications integrate through stable, documented interfaces.", col: 5, row: 1 },
        { id: "sec", label: "Identity & access", kind: "guard", tech: ["Managed identities", "Azure RBAC", "API authentication"], does: "Controls which services and users can reach which data.", why: "Secure access across public-sector applications.", col: 5, row: 2 },
        { id: "apps", label: "Applications & reporting", kind: "consumer", tech: ["Internal integrations", "Public service channels", "Reporting"], does: "County applications and reporting teams consume the services.", why: "Reliable data for county operations and residents.", col: 6, row: 1 },
      ],
      edges: [
        { from: "depts", to: "hubs", label: "events" },
        { from: "depts", to: "meta", label: "batches" },
        { from: "hubs", to: "spark" },
        { from: "meta", to: "spark" },
        { from: "spark", to: "dq" },
        { from: "dq", to: "store", label: "valid" },
        { from: "store", to: "api" },
        { from: "sec", to: "api" },
        { from: "api", to: "apps" },
      ],
      trace: ["depts", "hubs", "spark", "dq", "store", "api", "apps"],
      foundation: "Deployment and operations: Docker, AKS and Azure App Service, infrastructure as code, CI/CD with automated quality gates (unit tests, API contracts, linting, security checks), and logging, metrics, tracing, alerting and runbooks.",
    },
    contributions: [
      { area: "Service architecture", impl: "Governed REST contracts and reusable service boundaries" },
      { area: "Data ingestion", impl: "Metadata-driven pipelines with schema evolution" },
      { area: "Distributed processing", impl: "Azure Databricks, PySpark and Spark SQL" },
      { area: "Event streaming", impl: "Azure Event Hubs" },
      { area: "Analytical storage", impl: "Azure Synapse Analytics and Blob Storage" },
      { area: "Data quality", impl: "Schema validation, reconciliation and referential consistency" },
      { area: "Backend development", impl: "FastAPI, asynchronous processing and caching" },
      { area: "Cloud deployment", impl: "AKS, Azure App Service and Docker" },
      { area: "Security", impl: "Managed identities, Azure RBAC and API authentication" },
      { area: "DevOps", impl: "Infrastructure as code, CI/CD and automated quality gates" },
      { area: "Observability", impl: "Logging, metrics, tracing and alerting" },
      { area: "Reliability", impl: "Health checks, autoscaling and operational runbooks" },
    ],
    challenges: [
      { title: "Heterogeneous sources", detail: "Integrating departmental systems with different schemas and formats." },
      { title: "Schema change", detail: "Absorbing schema changes without disrupting downstream services." },
      { title: "Stable contracts", detail: "Keeping API contracts consistent as data evolves." },
      { title: "Secure access", detail: "Enforcing secure data access across applications." },
      { title: "Configuration drift", detail: "Preventing drift between development and production." },
      { title: "Diagnosis", detail: "Finding the cause of pipeline failures and API degradation quickly." },
    ],
    impact: {
      text: [
        "Reusable data services, standardised operational datasets, dependable reporting workflows and maintainable integrations across public-sector applications.",
        "Automated deployment controls, data validation, monitoring and documented recovery procedures kept the services operating predictably.",
      ],
    },
    stack: [
      { group: "Data engineering", items: ["Python", "SQL", "PySpark", "Apache Spark", "Azure Databricks"] },
      { group: "Cloud", items: ["Azure Synapse Analytics", "Azure Blob Storage", "Azure Event Hubs", "AKS", "Azure App Service"] },
      { group: "Backend", items: ["FastAPI", "REST APIs", "Microservices", "Asynchronous processing"] },
      { group: "Engineering", items: ["Docker", "Kubernetes", "CI/CD", "Infrastructure as code", "API contract testing"] },
      { group: "Security", items: ["Azure RBAC", "Managed identities", "API authentication"] },
    ],
    demo: {
      id: "pipeline",
      title: "Data pipeline & API",
      intro: "Send a batch of synthetic service records through ingestion, validation and processing, inject a schema change, then call the API that serves the result.",
    },
  },
  {
    slug: "ups",
    roleId: "ups",
    index: "04",
    company: "UPS",
    title: "Predictive Logistics, Demand Forecasting & Operational Optimization Platform",
    role: "Full Stack Data Science Developer",
    dates: "September 2017 – January 2020",
    industry: "Logistics & supply chain",
    focus: "Forecasting, optimisation, predictive analytics",
    cloud: "AWS",
    lead: "Turning shipment history into package-volume forecasts and capacity scenarios that planners can use in every planning cycle.",
    card: { title: "Predictive Logistics Intelligence", tech: ["Spark", "AWS Glue", "Redshift", "Time-series forecasting"] },
    scene: "logistics",
    palette: { name: "gold", a: "#f2c14e", b: "#ffe3a3" },
    overview: [
      "Scalable data science and forecasting that turns historical shipment information into predictive intelligence for logistics operations.",
      "Distributed data processing, time-series forecasting, reusable scoring services and scenario analysis support capacity planning across regions and service categories.",
    ],
    challenge: [
      "Package volumes move with seasonal demand, calendar events, regional delivery patterns and changing service requirements, and planners have to anticipate them.",
      "Forecasts had to be reliable and fit into recurring planning workflows, while staying reproducible and consistent from one cycle to the next.",
    ],
    solution: [
      "End-to-end forecasting pipelines in Python, SQL, Spark and AWS data services. Regression and time-series models use historical volumes, route characteristics, calendar effects and service levels.",
      "Reusable scoring APIs and dashboards let planners compare expected workloads and evaluate capacity, routing and service scenarios, with forecast logic kept separate from the planning interfaces.",
    ],
    architecture: {
      caption: "A forecasting system that planners can trust every cycle: reproducible, monitored and separate from the UI.",
      nodes: [
        { id: "ship", label: "Shipment & route data", kind: "source", tech: ["Shipments", "Routes", "Volumes", "Timing"], does: "Historical shipment, route, volume and timing records.", why: "The demand history every forecast learns from.", col: 0, row: 1 },
        { id: "batch", label: "Batch pipelines", kind: "process", tech: ["Amazon S3", "AWS Glue", "Amazon EMR", "Spark"], does: "Transforms shipment history into analytical tables.", why: "Clean, repeatable inputs for every planning cycle.", col: 1, row: 1 },
        { id: "redshift", label: "Analytical tables", kind: "store", tech: ["Amazon Redshift", "SQL"], does: "Historical demand tables for analysis and reporting.", why: "One place to compare regions and service segments.", col: 2, row: 0 },
        { id: "feat", label: "Feature pipelines", kind: "process", tech: ["Seasonality", "Calendar effects", "Route characteristics", "Service levels"], does: "Reusable features shared by training and scheduled scoring.", why: "Forecasts don't drift because features were built differently.", col: 2, row: 2 },
        { id: "models", label: "Forecast models", kind: "ai", tech: ["Regression", "Tree-based models", "Time-series forecasting", "Backtesting"], does: "Package-volume and demand models, selected by backtesting per region and segment.", why: "The right model for each demand pattern.", col: 3, row: 1 },
        { id: "scoring", label: "Scoring services", kind: "serve", tech: ["Docker", "Python APIs", "Batch scoring"], does: "Forecasts delivered through reusable scoring APIs and scheduled jobs.", why: "Planning tools consume predictions without owning model code.", col: 4, row: 1 },
        { id: "opt", label: "Scenario & optimisation", kind: "ai", tech: ["Capacity scenarios", "Routing", "Service scenarios"], does: "Combines forecasts with business constraints to compare options.", why: "Planners evaluate capacity before committing resources.", col: 5, row: 0 },
        { id: "monitor", label: "Monitoring & exceptions", kind: "guard", tech: ["Forecast error", "Model stability", "Delayed feeds", "Exception reports"], does: "Watches forecast error, feature drift and missing inputs.", why: "Data issues surface before a planning cycle, not after.", col: 5, row: 2 },
        { id: "planners", label: "Planners & dashboards", kind: "consumer", tech: ["Regional dashboards", "Planning interfaces"], does: "Regional demand and package-volume dashboards for planning teams.", why: "Expected workloads visible across regions in one view.", col: 6, row: 1 },
      ],
      edges: [
        { from: "ship", to: "batch" },
        { from: "batch", to: "redshift" },
        { from: "batch", to: "feat" },
        { from: "redshift", to: "models" },
        { from: "feat", to: "models" },
        { from: "models", to: "scoring", label: "versioned" },
        { from: "scoring", to: "opt" },
        { from: "scoring", to: "monitor" },
        { from: "opt", to: "planners" },
        { from: "monitor", to: "planners", label: "exceptions" },
      ],
      trace: ["ship", "batch", "feat", "models", "scoring", "opt", "planners"],
      foundation: "Automation: scheduled retraining and batch scoring with dependency checks and parameterised settings, artifact versioning and configuration tracking, and workflow orchestration on AWS.",
    },
    contributions: [
      { area: "Data engineering", impl: "Shipment, route, volume and timing datasets" },
      { area: "Distributed processing", impl: "Spark, PySpark and SQL" },
      { area: "Cloud data pipelines", impl: "Amazon S3, Glue, EMR and Redshift" },
      { area: "Feature engineering", impl: "Seasonality, historical demand and calendar effects" },
      { area: "Predictive modelling", impl: "Regression, tree-based models and time-series forecasting" },
      { area: "Model evaluation", impl: "Historical backtesting and benchmark comparisons" },
      { area: "Optimisation", impl: "Capacity, routing and service scenario evaluation" },
      { area: "Model serving", impl: "Docker and reusable Python scoring APIs" },
      { area: "Workflow automation", impl: "Scheduled training, batch scoring and retraining" },
      { area: "Reproducibility", impl: "Artifact versioning and configuration tracking" },
      { area: "Visualisation", impl: "Regional demand and package-volume dashboards" },
      { area: "Monitoring", impl: "Forecast error, model stability and delayed data feeds" },
    ],
    challenges: [
      { title: "Seasonality", detail: "Forecasting seasonal and regional demand variations." },
      { title: "Consistent features", detail: "Keeping features identical between training and scoring." },
      { title: "Many segments", detail: "Evaluating models across different service categories." },
      { title: "Imperfect inputs", detail: "Handling missing shipment inputs and delayed data feeds." },
      { title: "Real constraints", detail: "Combining predictions with operational constraints." },
      { title: "Reproducibility", detail: "Keeping scheduled forecasting workflows reproducible." },
    ],
    impact: {
      text: [
        "Proactive capacity planning, regional demand analysis and operational scenario evaluation through accessible, reproducible forecasting services.",
        "Planners could review expected workloads, spot unusual demand patterns and bring predictive insight into recurring planning cycles.",
      ],
    },
    stack: [
      { group: "Data science", items: ["Python", "Pandas", "NumPy", "Scikit-learn", "Regression", "Time-series forecasting"] },
      { group: "Data engineering", items: ["SQL", "Spark", "PySpark", "ETL", "Batch processing"] },
      { group: "AWS", items: ["Amazon S3", "AWS Glue", "Amazon EMR", "Amazon Redshift"] },
      { group: "Application engineering", items: ["Python APIs", "REST APIs", "Docker", "Model serving"] },
      { group: "Analytics", items: ["Backtesting", "Optimisation", "Scenario analysis", "Dashboards"] },
    ],
    demo: {
      id: "forecast",
      title: "Demand forecast & capacity planning",
      intro: "Forecast weekly package volume for a synthetic region, backtest it on held-out weeks, then set capacity and a peak-season scenario to see where the plan falls short.",
    },
  },
  {
    slug: "apollo",
    roleId: "apollo",
    index: "05",
    company: "Apollo Hospitals",
    title: "Healthcare Operational Analytics & Business Intelligence Platform",
    role: "Analytics Engineer",
    dates: "June 2014 – June 2017",
    industry: "Healthcare",
    focus: "ETL, data analytics, statistical analysis, BI",
    cloud: "Microsoft Azure",
    lead: "Consolidating hospital operational data into validated datasets and consistent reporting that stakeholders could rely on.",
    card: { title: "Healthcare Analytical Intelligence", tech: ["SQL Server", "Azure Data Factory", "Pandas", "Power BI"] },
    scene: "analytics",
    palette: { name: "teal", a: "#2dd4bf", b: "#8af3e3" },
    overview: [
      "Healthcare analytics and reporting workflows that consolidate hospital operational information into validated analytical datasets and consistent business intelligence.",
      "Hospital stakeholders use it to review workload, utilisation, billing, scheduling trends and operational performance with shared metric definitions.",
    ],
    challenge: [
      "Hospital operational data is spread across billing, scheduling, administrative and related systems.",
      "Inconsistent definitions, manual spreadsheet preparation and fragmented reporting made it hard to keep operational insight dependable.",
    ],
    solution: [
      "Python and SQL ETL workflows extract, transform, standardise and validate hospital operational datasets, separating extraction, transformation, semantic definitions and reporting.",
      "SQL Server, Azure SQL Database, Azure Data Factory and Power BI support recurring data preparation, analytical reporting and automated refreshes with dependency checks and failure handling.",
    ],
    architecture: {
      caption: "Extraction, transformation, shared definitions and reporting kept as separate layers.",
      nodes: [
        { id: "billing", label: "Billing", kind: "source", tech: ["Billing system"], does: "Billing records from the hospital's operational systems.", why: "One of the sources every financial report depends on.", col: 0, row: 0 },
        { id: "sched", label: "Scheduling", kind: "source", tech: ["Scheduling system"], does: "Appointments and scheduling data.", why: "Drives workload and utilisation reporting.", col: 0, row: 1 },
        { id: "admin", label: "Administrative", kind: "source", tech: ["Administrative systems"], does: "Administrative and related operational records.", why: "Completes the operational picture.", col: 0, row: 2 },
        { id: "extract", label: "Extraction", kind: "process", tech: ["SQL Server", "SQL"], does: "Pulls source datasets with controlled source mappings.", why: "Repeatable extracts instead of manual exports.", col: 1, row: 1 },
        { id: "transform", label: "Transformation", kind: "process", tech: ["Python", "Pandas", "SQL"], does: "Standardises source information across departments.", why: "Removes manual spreadsheet preparation.", col: 2, row: 1 },
        { id: "validate", label: "Validation & reconciliation", kind: "guard", tech: ["Completeness", "Duplicates", "Date ranges", "Category mappings", "Cross-source reconciliation"], does: "Checks data before it reaches dashboards.", why: "Stakeholders trust the numbers they review.", col: 3, row: 1 },
        { id: "azure", label: "Curated datasets", kind: "store", tech: ["Azure SQL Database", "Blob Storage"], does: "Validated analytical datasets ready for reporting.", why: "Reusable datasets for recurring reviews.", col: 4, row: 0 },
        { id: "semantic", label: "Shared metric definitions", kind: "process", tech: ["Semantic definitions", "Metric definitions"], does: "One definition of each metric used across departments.", why: "Departments compare like with like.", col: 4, row: 2 },
        { id: "bi", label: "Dashboards & reports", kind: "consumer", tech: ["Power BI", "Statistical analysis"], does: "Workload, utilisation and service-trend dashboards and reports.", why: "Consistent operational information for hospital reviews.", col: 5, row: 1 },
      ],
      edges: [
        { from: "billing", to: "extract" },
        { from: "sched", to: "extract" },
        { from: "admin", to: "extract" },
        { from: "extract", to: "transform" },
        { from: "transform", to: "validate" },
        { from: "validate", to: "azure", label: "valid" },
        { from: "validate", to: "semantic" },
        { from: "azure", to: "bi" },
        { from: "semantic", to: "bi" },
      ],
      trace: ["sched", "extract", "transform", "validate", "azure", "bi"],
      foundation: "Operations: Azure Data Factory scheduling with dependency checks and failure handling, coordinated Power BI refreshes, validation documentation and issue logs reviewed with reporting users.",
    },
    contributions: [
      { area: "Requirements analysis", impl: "Hospital reporting requirements and metric definitions" },
      { area: "Data extraction", impl: "SQL Server and operational source datasets" },
      { area: "ETL development", impl: "Python, Pandas and SQL" },
      { area: "Data transformation", impl: "Standardised analytical datasets" },
      { area: "Data quality", impl: "Completeness, duplicates and schema validation" },
      { area: "Reconciliation", impl: "Cross-source consistency and category mapping" },
      { area: "Statistical analysis", impl: "Segmentation, utilisation and trend analysis" },
      { area: "Cloud data services", impl: "Azure Data Factory, Azure SQL and Blob Storage" },
      { area: "Business intelligence", impl: "Power BI datasets and dashboards" },
      { area: "Reporting automation", impl: "Scheduled refreshes and dependency management" },
      { area: "Maintenance", impl: "Validation documentation and recurring issue resolution" },
    ],
    challenges: [
      { title: "Inconsistent data", detail: "Consolidating inconsistent hospital operational datasets." },
      { title: "Shared definitions", detail: "Maintaining the same reporting definitions across departments." },
      { title: "Manual work", detail: "Reducing manual spreadsheet preparation." },
      { title: "Bad records", detail: "Detecting duplicate and incomplete records." },
      { title: "Dependent refreshes", detail: "Coordinating dependent data refresh schedules." },
      { title: "Recurring issues", detail: "Resolving recurring reporting and data-quality problems at the source." },
    ],
    impact: {
      text: [
        "Consistent operational reporting, more accessible hospital performance information and less dependence on manual data preparation.",
        "Reusable analytical datasets and standardised metrics for recurring hospital operational reviews.",
      ],
    },
    stack: [
      { group: "Programming", items: ["Python", "SQL", "Pandas"] },
      { group: "Data engineering", items: ["ETL", "Data transformation", "Data quality", "Reconciliation"] },
      { group: "Databases", items: ["SQL Server", "Azure SQL Database"] },
      { group: "Cloud", items: ["Azure Data Factory", "Azure Blob Storage"] },
      { group: "Analytics", items: ["Power BI", "Statistical analysis", "Reporting automation"] },
    ],
    demo: {
      id: "dashboard",
      title: "Hospital operations dashboard",
      intro: "A fictional hospital's operational dashboard built on validated data. Filter by department and month, then switch validation off to see how duplicates and incomplete records distort the same report.",
    },
  },
];

export const caseBySlug = (slug: string) => caseStudies.find((c) => c.slug === slug);
export const caseByRole = (roleId: string) => caseStudies.find((c) => c.roleId === roleId);
