export const PORTFOLIO_OWNER_EMAIL = 'nk802220patel@gmail.com';

export const DEFAULT_PROFILE = {
  id: 'main',
  isPublic: true,
  fullName: 'Niraj Kumar',
  roleTitle: 'Generative AI Engineer | Python, FastAPI, LangGraph',
  tagline:
    'Generative AI Engineer with a background in industrial automation. I build AI agents and multilingual search tools with Python, FastAPI, and LangGraph.',
  bio: 'I combine a strong Electrical & Electronics Engineering foundation (RGPV, 8.73 CGPA) and industrial automation experience at GAIL (India) Limited with modern Generative AI engineering. From 5-step LangGraph agent workflows and Hindi/Hinglish/English document retrieval to OCR comparison pipelines and Django RBAC platforms, I focus on reliable, tested systems that solve real workflows.',
  location: 'Bihar, India',
  availability: 'Open to Generative AI & Full-Stack AI roles',
  yearsExperience: 4,
  modelsDeployed: 96,
  researchNotesCount: 8.73,
  portraitUrl: '/images/portrait.jpg',
  githubUrl: 'https://github.com/rajpatelniraj',
  linkedinUrl: 'https://linkedin.com/in/nirajkumarpatel',
  updatedAt: '2026-12-30T00:00:00.000Z',
};

export const LEETCODE_URL = 'https://leetcode.com/u/rajpatelniraj3';

export const DEFAULT_PROJECTS = [
  {
    id: 'sarkarisaathi',
    isPublic: true,
    title: 'SarkariSaathi',
    slug: 'sarkarisaathi',
    category: 'AI Agents & RAG',
    year: '2025',
    summary:
      '5-step LangGraph workflow that assesses eligibility for 3 government programs and lists required documents, paired with multilingual PDF retrieval in Hindi, Hinglish, and English.',
    challenge:
      'Citizens often struggle to interpret dense government scheme PDFs across Hindi, Hinglish, and English queries or determine which documents are needed to apply.',
    solution:
      'Designed a 5-step LangGraph workflow to assess eligibility across 3 government programs and list the required documents for each match, using PyMuPDF, TF-IDF, and cosine similarity to rank passages and cite up to 3 source pages per result.',
    impactMetric: '5-step LangGraph · Hindi/Hinglish/English',
    secondaryMetric: 'Up to 3 source page citations / result',
    architecture:
      'Multilingual Query (HI / Hinglish / EN) -> PyMuPDF Ingestion -> TF-IDF + Cosine Similarity Ranker -> 5-Step LangGraph Eligibility Workflow -> Cited Document Checklist',
    imageUrl: '/images/rag-engine.jpg',
    techStack: ['Python', 'FastAPI', 'LangGraph', 'PyMuPDF', 'TF-IDF', 'Cosine Similarity'],
    repoUrl: 'https://github.com/rajpatelniraj',
    liveUrl: 'https://github.com/rajpatelniraj',
    featured: true,
    order: 1,
    updatedAt: '2026-12-30T00:00:00.000Z',
  },
  {
    id: 'buildwise',
    isPublic: true,
    title: 'BuildWise',
    slug: 'buildwise',
    category: 'Document AI & OCR',
    year: '2025',
    summary:
      'Multilingual contractor quote extraction and price comparison tool supporting Hindi and English PDFs using PDF.js, Tesseract.js OCR, FastAPI, and LangGraph.',
    challenge:
      'Comparing multi-material contractor estimates across Hindi and English PDF quotations manually is error-prone and makes over-billing easy to miss.',
    solution:
      'Extracted prices from Hindi and English quotes with PDF.js and Tesseract.js, passing all 13 quote checks. Built automated line-item comparison across 2 contractors’ quotes for 5 materials, flagging a sample bill priced INR 16,740 (3.1%) above the local estimate.',
    impactMetric: '13/13 quote checks passed',
    secondaryMetric: 'Flagged INR 16,740 (3.1%) over-estimate',
    architecture:
      'Hindi / English PDF Quotes -> PDF.js + Tesseract.js OCR -> Price Normalizer -> LangGraph Comparison Workflow -> Local Estimate Variance Alert',
    imageUrl: '/images/vision-lab.jpg',
    techStack: ['FastAPI', 'LangGraph', 'JavaScript', 'PDF.js', 'Tesseract.js', 'OCR'],
    repoUrl: 'https://github.com/rajpatelniraj',
    liveUrl: 'https://github.com/rajpatelniraj',
    featured: true,
    order: 2,
    updatedAt: '2026-12-30T00:00:00.000Z',
  },
  {
    id: 'lifeadmin',
    isPublic: true,
    title: 'LifeAdmin',
    slug: 'lifeadmin',
    category: 'AI Agents & Automation',
    year: '2025',
    summary:
      'Personal operations assistant powered by a 5-node LangGraph workflow to prioritize deadlines, classify warranties, detect duplicate payments, and process voice commands.',
    challenge:
      'Tracking scattered bills, warranty expiry windows, and recurring payments manually leads to missed deadlines and accidental duplicate charges.',
    solution:
      'Developed a 5-node LangGraph workflow with PDFium, OCR, and Web Speech API. Correctly classified all 7 test warranties by expiry date (including the 30-day cutoff) and verified account isolation, OCR, reminders, and voice commands across 36 passing automated tests.',
    impactMetric: '36/36 automated tests passed',
    secondaryMetric: '7/7 warranties classified (30-day cutoff)',
    architecture:
      'Document / Voice Input (PDFium, OCR, Web Speech API) -> 5-Node LangGraph Router -> Deadline & Duplicate Payment Detector -> Isolated Account Reminder Engine',
    imageUrl: '/images/agent-orchestrator.jpg',
    techStack: ['Python', 'FastAPI', 'LangGraph', 'PDFium', 'OCR', 'Web Speech API'],
    repoUrl: 'https://github.com/rajpatelniraj',
    liveUrl: 'https://github.com/rajpatelniraj',
    featured: true,
    order: 3,
    updatedAt: '2026-12-30T00:00:00.000Z',
  },
  {
    id: 'edupilot',
    isPublic: true,
    title: 'EduPilot',
    slug: 'edupilot',
    category: 'Full-Stack AI',
    year: '2025',
    summary:
      'Multi-institute Django platform with 3-tier role-based access control and an optional OpenAI-powered study companion converting class notes into Hindi and English practice plans.',
    challenge:
      'Coaching institutes needed separated dashboards for owners, teachers, and students alongside fast, bilingual study revision material generated from raw class notes.',
    solution:
      'Implemented role-based access in Django for 3 groups across multiple institutes (distinct views of enrollment, attendance, and fees) and built a generator turning class notes into practice questions and 7-day study plans in Hindi and English.',
    impactMetric: '3-role multi-institute RBAC',
    secondaryMetric: 'Hindi & English 7-day study plans',
    architecture:
      'Multi-Institute Django Auth & RBAC (Owner / Teacher / Student) -> Enrollment, Attendance & Fees Views -> Class Note Parser -> Practice Quiz & 7-Day Plan Generator',
    imageUrl: '/images/llm-eval.jpg',
    techStack: ['Python', 'Django', 'OpenAI API (optional)', 'Role-Based Access Control'],
    repoUrl: 'https://github.com/rajpatelniraj',
    liveUrl: 'https://github.com/rajpatelniraj',
    featured: true,
    order: 4,
    updatedAt: '2026-12-30T00:00:00.000Z',
  },
];

export const DEFAULT_SKILLS = [
  {
    id: 'python-sql-js',
    isPublic: true,
    name: 'Python, SQL & JavaScript',
    category: 'Programming',
    proficiency: 92,
    years: 3,
    highlight: 'Core application logic, backend APIs, data queries, and web interactivity',
    order: 1,
    updatedAt: '2026-12-30T00:00:00.000Z',
  },
  {
    id: 'excel-vba',
    isPublic: true,
    name: 'Excel VBA Automation',
    category: 'Programming',
    proficiency: 90,
    years: 2,
    highlight: 'Cut daily gas distribution email prep time by 96% at GAIL (India) Limited',
    order: 2,
    updatedAt: '2026-12-30T00:00:00.000Z',
  },
  {
    id: 'llms-rag-agents',
    isPublic: true,
    name: 'LLMs, AI Agents & RAG',
    category: 'Generative AI',
    proficiency: 90,
    years: 2,
    highlight: 'Retrieval-Augmented Generation, fine-tuning, and structured prompt engineering',
    order: 3,
    updatedAt: '2026-12-30T00:00:00.000Z',
  },
  {
    id: 'langgraph-langchain',
    isPublic: true,
    name: 'LangGraph & LangChain',
    category: 'AI & ML Tools',
    proficiency: 92,
    years: 2,
    highlight: 'Multi-step 5-node stateful agent workflows with verification & routing',
    order: 4,
    updatedAt: '2026-12-30T00:00:00.000Z',
  },
  {
    id: 'hf-ollama-sklearn',
    isPublic: true,
    name: 'Hugging Face, Ollama & scikit-learn',
    category: 'AI & ML Tools',
    proficiency: 84,
    years: 2,
    highlight: 'Local & open-weight model experimentation, TF-IDF & cosine similarity ranking',
    order: 5,
    updatedAt: '2026-12-30T00:00:00.000Z',
  },
  {
    id: 'fastapi-django',
    isPublic: true,
    name: 'FastAPI, Django & REST APIs',
    category: 'Backend & Data',
    proficiency: 91,
    years: 2,
    highlight: 'Production API services, multi-institute RBAC, OCR & document pipelines',
    order: 6,
    updatedAt: '2026-12-30T00:00:00.000Z',
  },
  {
    id: 'databases-vector',
    isPublic: true,
    name: 'MySQL, MongoDB & ChromaDB',
    category: 'Backend & Data',
    proficiency: 86,
    years: 2,
    highlight: 'Relational records, document stores, and vector search indexing',
    order: 7,
    updatedAt: '2026-12-30T00:00:00.000Z',
  },
  {
    id: 'devops-tools',
    isPublic: true,
    name: 'Docker, Kubernetes & CI/CD',
    category: 'Developer Tools',
    proficiency: 80,
    years: 2,
    highlight: 'Containerization, Git/GitHub workflows, Postman API testing, VS Code',
    order: 8,
    updatedAt: '2026-12-30T00:00:00.000Z',
  },
];

export const DEFAULT_EXPERIENCE = [
  {
    id: 'gail-apprentice',
    isPublic: true,
    role: 'Graduate Engineering Apprentice',
    organization: 'GAIL (India) Limited',
    period: 'Dec 2024 — Dec 2025',
    location: 'Gaya, Bihar',
    summary:
      'Industrial automation and gas distribution operations apprenticeship focused on workflow automation, PLC/SCADA troubleshooting, telemetry reporting, and sensor reliability.',
    achievements: [
      'Reduced the time spent preparing daily gas distribution emails by 96% using Excel VBA.',
      'Monitored 50 pieces of equipment, supported PLC and SCADA troubleshooting, and helped resolve 20 faults.',
      'Compiled equipment readings and gas distribution data into 10 Excel reports per week.',
      'Assisted with the calibration and preventive maintenance of industrial sensors and field instruments.',
    ],
    order: 1,
    updatedAt: '2026-12-30T00:00:00.000Z',
  },
];

export const DEFAULT_RESEARCH_NOTES = [
  {
    id: 'edu-rgpv',
    isPublic: true,
    title: 'B.Tech in Electrical & Electronics Engineering',
    topic: 'Education · RGPV',
    readTime: 'CGPA 8.73 / 10',
    publishedDate: '2019 — 2023',
    excerpt:
      'Rajiv Gandhi Proudyogiki Vishwavidyalaya (RGPV) — Graduated with 8.73/10 CGPA, building a strong analytical foundation for industrial automation and applied AI.',
    content:
      'Completed Bachelor of Technology in Electrical and Electronics Engineering at Rajiv Gandhi Proudyogiki Vishwavidyalaya (RGPV) from 2019 to 2023 with a CGPA of 8.73/10.\n\nThis engineering background directly supported my industrial apprenticeship at GAIL (India) Limited — working with PLC/SCADA systems, sensor calibration, and high-reliability process automation — before transitioning into Generative AI engineering and multi-step LangGraph systems.',
    updatedAt: '2026-12-30T00:00:00.000Z',
  },
  {
    id: 'cert-tutedude-genai',
    isPublic: true,
    title: 'Generative AI Certification · Grade A+',
    topic: 'Certification · TuteDude',
    readTime: 'Grade A+',
    publishedDate: 'Certified',
    excerpt:
      'Completed all modules covering Python, machine learning, deep learning, NLP, large language models, RAG, LangChain, agentic AI, and vector databases.',
    content:
      'Earned Grade A+ in the Generative AI program from TuteDude.\n\nCore curriculum covered Python, machine learning, deep learning, NLP, large language models (LLMs), Retrieval-Augmented Generation (RAG), LangChain, agentic AI workflows, and vector databases — applied directly across projects including SarkariSaathi, BuildWise, LifeAdmin, and EduPilot.',
    updatedAt: '2026-12-30T00:00:00.000Z',
  },
  {
    id: 'cert-linkedin-fullstack',
    isPublic: true,
    title: 'Full-Stack JavaScript Development',
    topic: 'Training · LinkedIn Learning',
    readTime: 'MongoDB · Node · React',
    publishedDate: '2023',
    excerpt:
      'Learning Full-Stack JavaScript Development covering MongoDB, Node.js, and React for building responsive end-to-end web applications.',
    content:
      'Completed LinkedIn Learning certification: "Learning Full-Stack JavaScript Development: MongoDB, Node, and React" (2023).\n\nEquipped me to pair Python/FastAPI/LangGraph AI backends with clean, interactive web interfaces and full-stack database workflows.',
    updatedAt: '2026-12-30T00:00:00.000Z',
  },
];
