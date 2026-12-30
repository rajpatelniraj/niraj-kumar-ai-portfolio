import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { applicationDefault, getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import {
  DEFAULT_EXPERIENCE,
  DEFAULT_PROFILE,
  DEFAULT_PROJECTS,
  DEFAULT_RESEARCH_NOTES,
  DEFAULT_SKILLS,
} from './shared/defaultPortfolio.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const configPath = path.join(__dirname, 'firebase-applet-config.json');
const firebaseConfig = fs.existsSync(configPath)
  ? JSON.parse(fs.readFileSync(configPath, 'utf8'))
  : null;

let adminDb = null;
try {
  if (firebaseConfig?.projectId && firebaseConfig?.firestoreDatabaseId) {
    const adminApp =
      getApps().length > 0
        ? getApps()[0]
        : initializeApp({
            credential: applicationDefault(),
            projectId: firebaseConfig.projectId,
          });
    adminDb = getFirestore(adminApp, firebaseConfig.firestoreDatabaseId);
  }
} catch (err) {
  console.warn('Firestore Admin initialization skipped:', err?.message || err);
}

let snapshotCache = { ts: 0, data: null };

async function loadPublicPortfolioContext() {
  const now = Date.now();
  if (snapshotCache.data && now - snapshotCache.ts < 15000) {
    return snapshotCache.data;
  }

  const fallback = {
    profile: DEFAULT_PROFILE,
    projects: DEFAULT_PROJECTS,
    skills: DEFAULT_SKILLS,
    experience: DEFAULT_EXPERIENCE,
    notes: DEFAULT_RESEARCH_NOTES,
    source: 'default_seed',
  };

  if (!adminDb) return fallback;

  try {
    const [profileSnap, projSnap, skillSnap, expSnap, noteSnap] =
      await Promise.all([
        adminDb
          .collection('portfolio_profile')
          .where('isPublic', '==', true)
          .limit(1)
          .get(),
        adminDb
          .collection('projects')
          .where('isPublic', '==', true)
          .limit(30)
          .get(),
        adminDb
          .collection('skills')
          .where('isPublic', '==', true)
          .limit(50)
          .get(),
        adminDb
          .collection('experience')
          .where('isPublic', '==', true)
          .limit(20)
          .get(),
        adminDb
          .collection('research_notes')
          .where('isPublic', '==', true)
          .limit(30)
          .get(),
      ]);

    const profile = profileSnap.empty
      ? DEFAULT_PROFILE
      : { id: profileSnap.docs[0].id, ...profileSnap.docs[0].data() };

    const projects = projSnap.empty
      ? DEFAULT_PROJECTS
      : projSnap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => (a.order ?? 99) - (b.order ?? 99));

    const skills = skillSnap.empty
      ? DEFAULT_SKILLS
      : skillSnap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => (a.order ?? 99) - (b.order ?? 99));

    const experience = expSnap.empty
      ? DEFAULT_EXPERIENCE
      : expSnap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => (a.order ?? 99) - (b.order ?? 99));

    const notes = noteSnap.empty
      ? DEFAULT_RESEARCH_NOTES
      : noteSnap.docs.map((d) => ({ id: d.id, ...d.data() }));

    const data = {
      profile,
      projects,
      skills,
      experience,
      notes,
      source: projSnap.empty && profileSnap.empty ? 'default_seed' : 'live_db',
    };
    snapshotCache = { ts: now, data };
    return data;
  } catch (err) {
    console.warn('Public portfolio read fallback:', err?.message || err);
    return fallback;
  }
}

function tokenize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9+.#/\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2);
}

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'are', 'was', 'were',
  'have', 'has', 'had', 'your', 'you', 'our', 'about', 'what', 'how', 'can',
  'will', 'into', 'over', 'more', 'also', 'than', 'then', 'when', 'where',
  'who', 'why', 'which', 'been', 'being', 'does', 'did', 'tell', 'show', 'give',
  'me', 'is', 'in', 'on', 'at', 'to', 'of', 'a', 'an', 'or', 'as', 'by', 'be',
]);

function keyTerms(text) {
  return [...new Set(tokenize(text).filter((w) => !STOP_WORDS.has(w)))];
}

function scoreOverlap(queryTerms, corpusText) {
  const lower = String(corpusText || '').toLowerCase();
  let score = 0;
  for (const term of queryTerms) {
    if (lower.includes(term)) {
      score += term.length > 4 ? 2.5 : 1.5;
    }
  }
  return score;
}

async function callGeminiIfConfigured(prompt, systemInstruction, jsonMode = false) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
    const body = {
      systemInstruction: { parts: [{ text: systemInstruction }] },
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: jsonMode ? 0.3 : 0.55,
        maxOutputTokens: 1200,
        ...(jsonMode ? { responseMimeType: 'application/json' } : {}),
      },
    };
    const resp = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(12000),
    });
    if (!resp.ok) return null;
    const json = await resp.json();
    const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
    return text || null;
  } catch {
    return null;
  }
}

function buildLocalAssistantReply(message, ctx) {
  const lower = message.toLowerCase();
  const terms = keyTerms(message);

  const rankedProjects = ctx.projects
    .map((p) => ({
      item: p,
      score: scoreOverlap(
        terms,
        `${p.title} ${p.category} ${p.summary} ${p.challenge || ''} ${p.solution || ''} ${(p.techStack || []).join(' ')} ${p.impactMetric}`
      ),
    }))
    .sort((a, b) => b.score - a.score);

  const rankedSkills = ctx.skills
    .map((s) => ({
      item: s,
      score: scoreOverlap(terms, `${s.name} ${s.category} ${s.highlight || ''}`),
    }))
    .sort((a, b) => b.score - a.score);

  const citations = [];
  let reply = '';
  let suggestions = [
    'Tell me about SarkariSaathi and multilingual search',
    'What did Niraj automate at GAIL (India) Limited?',
    'Summarize BuildWise and LifeAdmin test results',
    'Show education, RGPV CGPA, and certifications',
  ];

  if (/(hire|available|contact|email|phone|call|remote|location|bihar|github|linkedin|leetcode)/.test(lower)) {
    reply = `**${ctx.profile.fullName}** is based in **${ctx.profile.location}** and is currently **${ctx.profile.availability.toLowerCase()}**.\n\n• **GitHub:** github.com/rajpatelniraj\n• **LinkedIn:** linkedin.com/in/nirajkumarpatel\n• **LeetCode:** leetcode.com/u/rajpatelniraj3\n\nPlease use the verified **Contact** form on this page to send an inquiry or project brief directly.`;
    citations.push({
      title: ctx.profile.fullName,
      type: 'Profile',
      highlight: ctx.profile.location,
    });
    suggestions = [
      'Tell me about SarkariSaathi',
      'What is Niraj’s core tech stack?',
      'Summarize GAIL (India) Limited experience',
    ];
  } else if (/(sarkari|scheme|gov|tfidf|tf-idf|cosine|pymupdf|hinglish|multilingual|rag|search)/.test(lower)) {
    const p = ctx.projects.find((x) => /sarkari/i.test(x.title)) || rankedProjects[0]?.item;
    reply = `**${p.title}** (${p.category}) is a multilingual government-scheme assistant built with **${(p.techStack || []).join(', ')}**:\n\n• Designed a **5-step LangGraph workflow** to assess eligibility for **3 government programs** and list the documents required for each match.\n• Ranked PDF passages using **TF-IDF and cosine similarity** for queries in **Hindi, Hinglish, and English**, citing up to **3 source pages per result**.`;
    citations.push({ title: p.title, type: 'Project', highlight: p.impactMetric });
    suggestions = [
      'Tell me about BuildWise OCR checks',
      'How does LifeAdmin handle deadlines and tests?',
      'What is EduPilot’s RBAC architecture?',
    ];
  } else if (/(buildwise|quote|contractor|tesseract|pdf\.js|ocr|bill|16,740|16740|material)/.test(lower)) {
    const p = ctx.projects.find((x) => /buildwise/i.test(x.title)) || rankedProjects[0]?.item;
    reply = `**${p.title}** (${p.category}) automates contractor quotation checks across Hindi and English documents:\n\n• Extracted prices from Hindi and English quotes with **PDF.js and Tesseract.js**. Passed **all 13 quote checks**.\n• Compared **2 contractors’ quotes for 5 materials**, flagging a sample bill priced **INR 16,740 (3.1%)** above the local estimate.`;
    citations.push({ title: p.title, type: 'Project', highlight: p.impactMetric });
  } else if (/(lifeadmin|warranty|duplicate|pdfium|speech|voice|36|test|deadline)/.test(lower)) {
    const p = ctx.projects.find((x) => /lifeadmin/i.test(x.title)) || rankedProjects[0]?.item;
    reply = `**${p.title}** (${p.category}) is a personal operations assistant built with **${(p.techStack || []).join(', ')}**:\n\n• Developed a **5-node LangGraph workflow** to prioritize deadlines and flag potential duplicate payments.\n• Correctly classified **all 7 test warranties** by expiry date, including the **30-day cutoff**.\n• Verified account isolation, OCR, reminders, and voice commands with **36 automated tests — all 36 passed**.`;
    citations.push({ title: p.title, type: 'Project', highlight: p.impactMetric });
  } else if (/(edupilot|django|rbac|role|institute|teacher|student|study|openai|notes)/.test(lower)) {
    const p = ctx.projects.find((x) => /edupilot/i.test(x.title)) || rankedProjects[0]?.item;
    reply = `**${p.title}** (${p.category}) is a multi-institute education platform built with **${(p.techStack || []).join(', ')}**:\n\n• Implemented **role-based access control (RBAC)** in Django for **3 groups** across multiple institutes, giving owners, teachers, and students distinct views of enrollment, attendance, and fees.\n• Built a generator that turns class notes into practice questions and **7-day study plans in Hindi and English**.`;
    citations.push({ title: p.title, type: 'Project', highlight: p.impactMetric });
  } else if (/(gail|experience|job|apprentice|plc|scada|vba|excel|gas|sensor|gaya|industrial|automation)/.test(lower)) {
    const exp = ctx.experience[0];
    reply = `At **${exp.organization}** (${exp.location}, *${exp.period}*), ${ctx.profile.fullName} worked as a **${exp.role}**:\n\n${exp.achievements.map((a) => `• ${a}`).join('\n')}`;
    citations.push({ title: `${exp.role} · ${exp.organization}`, type: 'Experience', highlight: exp.period });
    suggestions = [
      'Show Niraj’s 4 AI projects',
      'What technical skills does Niraj have?',
      'Share education and certifications',
    ];
  } else if (/(educat|degree|b\.?tech|college|rgpv|cgpa|cert|tutedude|linkedin|course|training)/.test(lower)) {
    reply = `**Education:**\n• **B.Tech in Electrical and Electronics Engineering** — Rajiv Gandhi Proudyogiki Vishwavidyalaya (**RGPV**), 2019–2023 · **CGPA 8.73/10**\n\n**Certifications & Training:**\n• **Generative AI | TuteDude — Grade A+:** Python, machine learning, deep learning, NLP, LLMs, RAG, LangChain, agentic AI, and vector databases.\n• **Learning Full-Stack JavaScript Development: MongoDB, Node, and React | LinkedIn Learning (2023)**`;
    ctx.notes.forEach((n) => {
      citations.push({ title: n.title, type: n.topic, highlight: n.readTime });
    });
  } else if (/(skill|stack|tech|python|sql|javascript|fastapi|django|langgraph|langchain|chroma|docker|kubernetes|ollama|hugging)/.test(lower)) {
    const grouped = {};
    for (const s of ctx.skills) {
      grouped[s.category] = grouped[s.category] || [];
      grouped[s.category].push(s.name);
    }
    const lines = Object.entries(grouped)
      .map(([cat, list]) => `• **${cat}:** ${list.join(', ')}`)
      .join('\n');
    reply = `Here is **${ctx.profile.fullName}**'s technical stack directly from his resume:\n\n${lines}`;
    rankedSkills.slice(0, 3).forEach(({ item }) => {
      citations.push({ title: item.name, type: item.category, highlight: `${item.years} yrs` });
    });
  } else if (rankedProjects[0]?.score > 0) {
    const topP = rankedProjects[0].item;
    reply = `The closest match in **${ctx.profile.fullName}**'s portfolio is **${topP.title}** (${topP.category}):\n\n${topP.summary}\n• **Highlight:** ${topP.impactMetric}${topP.secondaryMetric ? ` · ${topP.secondaryMetric}` : ''}`;
    citations.push({ title: topP.title, type: 'Project', highlight: topP.impactMetric });
  } else {
    reply = `I'm **${ctx.profile.fullName}**'s portfolio guide — grounded directly in his resume.\n\n**Featured Projects:**\n${ctx.projects.map((p) => `• **${p.title}** — ${p.impactMetric}`).join('\n')}\n\n**Experience:** Graduate Engineering Apprentice at **GAIL (India) Limited** (96% email prep time reduction via Excel VBA).\n\nAsk about any project, skill, education, or paste a job description in the **JD Fit Analyzer**.`;
    ctx.projects.slice(0, 3).forEach((p) => {
      citations.push({ title: p.title, type: 'Project', highlight: p.impactMetric });
    });
  }

  return { reply, citations, suggestions, engine: 'Grounded Retrieval Engine' };
}

function buildLocalJdAnalysis(jdText, ctx) {
  const lower = jdText.toLowerCase();

  const skillCatalog = [
    { label: 'Python & FastAPI Backend', cat: 'Programming & Backend', kw: ['python', 'fastapi', 'rest api', 'rest apis', 'api', 'backend'] },
    { label: 'LangGraph & Agentic Workflows', cat: 'AI & ML Tools', kw: ['langgraph', 'langchain', 'agent', 'agentic', 'workflow', 'orchestrat', 'multi-step'] },
    { label: 'LLMs, RAG & Prompt Engineering', cat: 'Generative AI', kw: ['llm', 'rag', 'retrieval', 'generative ai', 'genai', 'prompt', 'fine-tun', 'openai', 'nlp'] },
    { label: 'Document AI, PDF Parsing & OCR', cat: 'Document AI', kw: ['ocr', 'pdf', 'tesseract', 'pymupdf', 'pdfium', 'pdf.js', 'document', 'multilingual', 'hindi'] },
    { label: 'Django & Role-Based Access Control', cat: 'Backend & Data', kw: ['django', 'rbac', 'role-based', 'multi-tenant', 'auth'] },
    { label: 'Hugging Face, Ollama & scikit-learn', cat: 'AI & ML Tools', kw: ['hugging face', 'ollama', 'scikit', 'tf-idf', 'cosine', 'machine learning', 'deep learning'] },
    { label: 'Databases & Vector Search (MySQL/MongoDB/ChromaDB)', cat: 'Backend & Data', kw: ['sql', 'mysql', 'mongodb', 'chromadb', 'vector', 'database', 'chroma'] },
    { label: 'JavaScript & Full-Stack Web (Node/React)', cat: 'Full-Stack', kw: ['javascript', 'node', 'react', 'web speech', 'frontend', 'full-stack', 'fullstack'] },
    { label: 'DevOps & Engineering Tools (Docker/K8s/CI-CD)', cat: 'Developer Tools', kw: ['docker', 'kubernetes', 'k8s', 'ci/cd', 'git', 'github', 'postman', 'vs code'] },
    { label: 'Automation & Analytics (Excel VBA / PLC / SCADA)', cat: 'Industrial Automation', kw: ['vba', 'excel', 'plc', 'scada', 'automation', 'sensor', 'industrial', 'report'] },
    { label: 'Automated Testing & Reliability', cat: 'Quality', kw: ['test', 'testing', 'automated', 'qa', 'reliability', 'verification'] },
  ];

  const matchedSkills = [];
  for (const item of skillCatalog) {
    if (item.kw.some((k) => lower.includes(k))) {
      matchedSkills.push({
        name: item.label,
        category: item.cat,
        evidence: 'Explicitly listed and demonstrated across Niraj Kumar’s resume projects & training.',
      });
    }
  }

  const gapKeywords = [
    { label: 'Large-Scale Years of Experience (5+ yrs)', kw: ['5+ years', '6+ years', '7+ years', '8+ years', 'staff engineer', 'principal'], mitigation: 'Hands-on B.Tech EEE graduate (8.73 CGPA) with 1 year GAIL apprenticeship and 4 shipped, tested AI projects.' },
    { label: 'PyTorch / Distributed Training (CUDA/DeepSpeed)', kw: ['cuda', 'deepspeed', 'fsdp', 'megatron', 'triton'], mitigation: 'Strong foundations in Hugging Face, Ollama, RAG, LangGraph, and Generative AI (TuteDude Grade A+).' },
    { label: 'Cloud-Native Go / Rust / Java', kw: ['golang', 'rust', 'spring boot', 'scala', 'c++'], mitigation: 'Primary production stack is Python (FastAPI, Django), SQL, and JavaScript.' },
  ];

  const gapAreas = gapKeywords
    .filter((g) => g.kw.some((k) => lower.includes(k)))
    .map((g) => ({ name: g.label, mitigation: g.mitigation }));

  if (matchedSkills.length === 0) {
    ctx.skills.slice(0, 4).forEach((s) => {
      matchedSkills.push({
        name: s.name,
        category: s.category,
        evidence: s.highlight || 'Listed in Niraj Kumar’s technical skills.',
      });
    });
  }

  const rawBase = 62 + Math.min(32, matchedSkills.length * 5);
  const overallScore = Math.max(55, Math.min(96, Math.round(rawBase - gapAreas.length * 6)));

  const jdTerms = keyTerms(jdText);
  const recommendedProjects = ctx.projects
    .map((p) => ({
      p,
      score: scoreOverlap(
        jdTerms,
        `${p.title} ${p.category} ${p.summary} ${(p.techStack || []).join(' ')} ${p.impactMetric}`
      ),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map(({ p }) => ({
      title: p.title,
      impactMetric: p.impactMetric,
      reason: p.summary,
    }));

  const verdict =
    overallScore >= 86
      ? 'Strong Match'
      : overallScore >= 75
        ? 'Good Fit'
        : 'Partial / Growth Fit';

  const firstLine = jdText
    .split(/\n+/)
    .map((l) => l.trim())
    .find((l) => l.length > 6 && l.length < 110);

  return {
    overallScore,
    verdict,
    roleSummary: firstLine || 'Generative AI / Python Backend Role',
    matchedSkills: matchedSkills.slice(0, 7),
    gapAreas: gapAreas.slice(0, 3),
    recommendedProjects,
    pitchSummary: `${ctx.profile.fullName} brings practical experience in Python, FastAPI, Django, LangGraph, RAG, and OCR pipelines — plus a 1-year industrial automation apprenticeship at GAIL (India) Limited (96% email prep time reduction via Excel VBA) and a B.Tech EEE degree from RGPV (8.73/10 CGPA). Best supporting projects: ${recommendedProjects
      .slice(0, 2)
      .map((p) => `${p.title} (${p.impactMetric})`)
      .join(' and ')}.`,
    engine: 'Weighted Skill-Graph Analyzer',
  };
}

function buildLocalScopeEstimate(input) {
  const { projectType = 'Multilingual RAG / Scheme Assistant', goal = '', scale = 'MVP / Pilot', timeline = '4–6 weeks', dataReadiness = 'Partially structured' } = input;
  const lower = `${projectType} ${goal}`.toLowerCase();

  let complexity = scale.includes('Enterprise') ? 'Enterprise Platform' : scale.includes('MVP') ? 'Focused Sprint' : 'Production System';
  let minEst = 3500;
  let maxEst = 7500;
  let architectureLayers = [
    { stage: '1. Document & Data Ingestion', detail: 'Parse PDFs/notes using PyMuPDF, PDF.js, PDFium, or Tesseract.js OCR with language handling (HI/EN).' },
    { stage: '2. LangGraph Agent Workflow', detail: 'Multi-step deterministic state graph with structured verification, routing, and citation checks.' },
    { stage: '3. Backend API & Access Control', detail: 'FastAPI or Django REST services with MySQL/MongoDB/ChromaDB and role-based access isolation.' },
    { stage: '4. Testing & Web UI', detail: 'Responsive web interface with automated test verification across OCR, retrieval, and user flows.' },
  ];
  let recommendedStack = ['Python', 'FastAPI', 'LangGraph', 'ChromaDB', 'Docker', 'JavaScript'];

  if (/ocr|quote|bill|invoice|document/.test(lower)) {
    recommendedStack = ['Python', 'FastAPI', 'LangGraph', 'PDF.js', 'Tesseract.js', 'OCR'];
    minEst = 3000;
    maxEst = 6500;
  } else if (/django|portal|rbac|edu|institute|study/.test(lower)) {
    recommendedStack = ['Python', 'Django', 'OpenAI API', 'MySQL', 'RBAC', 'REST APIs'];
    minEst = 4000;
    maxEst = 8500;
  } else if (/rag|search|multilingual|hinglish|hindi/.test(lower)) {
    recommendedStack = ['Python', 'FastAPI', 'LangGraph', 'PyMuPDF', 'ChromaDB', 'TF-IDF'];
    minEst = 3500;
    maxEst = 7500;
  }

  const mult = scale.includes('Enterprise') ? 2.2 : scale.includes('Growth') || scale.includes('Team') ? 1.45 : 1.0;
  const finalMin = Math.round((minEst * mult) / 250) * 250;
  const finalMax = Math.round((maxEst * mult) / 250) * 250;

  return {
    projectTitle: projectType,
    estimatedTimeline: timeline,
    investmentRange: `$${finalMin.toLocaleString('en-US')} – $${finalMax.toLocaleString('en-US')}`,
    complexity,
    architectureLayers,
    milestones: [
      { phase: 'Discovery & Data Setup', duration: 'Week 1', deliverables: 'Sample document audit, schema setup, and acceptance test checklist.' },
      { phase: 'Core Workflow & API', duration: 'Weeks 2–3', deliverables: 'LangGraph workflow, OCR/retrieval pipeline, and FastAPI/Django endpoints.' },
      { phase: 'Testing, UI & Handoff', duration: 'Week 4+', deliverables: 'Responsive web UI, automated test suite, Docker setup, and documentation.' },
    ],
    riskMitigations: [
      'Validate OCR/retrieval accuracy on real Hindi & English sample documents in Week 1.',
      'Enforce deterministic workflow steps and citations rather than unconstrained prompts.',
      'Add automated tests covering account isolation, edge cases, and failure fallbacks.',
    ],
    recommendedStack,
    executiveSummary: `Scoped as a ${complexity.toLowerCase()} tailored for ${scale.toLowerCase()} usage with ${dataReadiness.toLowerCase()} data. Mirrors the tested engineering pattern used across SarkariSaathi, BuildWise, LifeAdmin, and EduPilot.`,
    engine: 'Architecture & Scope Synthesizer',
  };
}

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'ai-portfolio-studio',
    owner: DEFAULT_PROFILE.fullName,
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/portfolio/seed-template', (_req, res) => {
  res.json({
    profile: DEFAULT_PROFILE,
    projects: DEFAULT_PROJECTS,
    skills: DEFAULT_SKILLS,
    experience: DEFAULT_EXPERIENCE,
    researchNotes: DEFAULT_RESEARCH_NOTES,
  });
});

app.post('/api/ai/chat', async (req, res) => {
  const message = String(req.body?.message || '').trim().slice(0, 1200);
  if (!message) {
    res.status(400).json({ error: 'Please enter a message.' });
    return;
  }

  const ctx = await loadPublicPortfolioContext();
  const systemPrompt = `You are the interactive AI Portfolio Assistant for ${ctx.profile.fullName}, a ${ctx.profile.roleTitle}. Answer concisely, accurately, and warmly using ONLY the provided resume/portfolio context. Never invent employers, degrees, metrics, or private phone numbers/emails. Use crisp bullet points when helpful.\n\nPROFILE: ${JSON.stringify(ctx.profile)}\nPROJECTS: ${JSON.stringify(ctx.projects.map((p) => ({ title: p.title, category: p.category, summary: p.summary, impactMetric: p.impactMetric, secondaryMetric: p.secondaryMetric, techStack: p.techStack, architecture: p.architecture })))}\nSKILLS: ${JSON.stringify(ctx.skills.map((s) => ({ name: s.name, category: s.category, highlight: s.highlight })))}\nEXPERIENCE: ${JSON.stringify(ctx.experience.map((e) => ({ role: e.role, organization: e.organization, period: e.period, location: e.location, achievements: e.achievements })))}\nEDUCATION & CERTIFICATIONS: ${JSON.stringify(ctx.notes.map((n) => ({ title: n.title, topic: n.topic, publishedDate: n.publishedDate, excerpt: n.excerpt })))}`;

  const localResult = buildLocalAssistantReply(message, ctx);
  const geminiText = await callGeminiIfConfigured(message, systemPrompt, false);

  if (geminiText) {
    res.json({
      reply: geminiText,
      citations: localResult.citations,
      suggestions: localResult.suggestions,
      engine: 'Gemini 2.5 Flash · Grounded',
    });
    return;
  }

  res.json(localResult);
});

app.post('/api/ai/analyze-jd', async (req, res) => {
  const jdText = String(req.body?.jobDescription || '').trim().slice(0, 8000);
  if (jdText.length < 30) {
    res.status(400).json({
      error: 'Please paste at least a short job description (30+ characters).',
    });
    return;
  }

  const ctx = await loadPublicPortfolioContext();
  const localResult = buildLocalJdAnalysis(jdText, ctx);

  const geminiJson = await callGeminiIfConfigured(
    `Analyze this job description against the candidate profile and return strict JSON with keys: overallScore (number 50-96), verdict (string), roleSummary (string), matchedSkills (array of {name, evidence, category}), gapAreas (array of {name, mitigation}), recommendedProjects (array of {title, impactMetric, reason}), pitchSummary (string).\n\nJOB DESCRIPTION:\n${jdText}\n\nCANDIDATE:\n${JSON.stringify({ profile: ctx.profile, skills: ctx.skills, projects: ctx.projects.map((p) => ({ title: p.title, category: p.category, summary: p.summary, impactMetric: p.impactMetric, techStack: p.techStack })), experience: ctx.experience, educationAndCerts: ctx.notes })}`,
    'You are an expert AI recruiting & technical evaluation analyst. Always return valid JSON grounded strictly in the candidate data. Never invent experience.',
    true
  );

  if (geminiJson) {
    try {
      const parsed = JSON.parse(geminiJson);
      if (typeof parsed.overallScore === 'number' && Array.isArray(parsed.matchedSkills)) {
        res.json({ ...parsed, engine: 'Gemini 2.5 Flash · Grounded' });
        return;
      }
    } catch {
      // Fall through to deterministic analysis
    }
  }

  res.json(localResult);
});

app.post('/api/ai/estimate-scope', async (req, res) => {
  const payload = {
    projectType: String(req.body?.projectType || 'Multilingual RAG / Scheme Assistant').slice(0, 120),
    goal: String(req.body?.goal || '').slice(0, 2000),
    scale: String(req.body?.scale || 'MVP / Pilot').slice(0, 80),
    timeline: String(req.body?.timeline || '4–6 weeks').slice(0, 80),
    dataReadiness: String(req.body?.dataReadiness || 'Partially structured').slice(0, 80),
  };

  const localResult = buildLocalScopeEstimate(payload);
  const geminiJson = await callGeminiIfConfigured(
    `Generate a realistic AI engineering project scope estimate in strict JSON with keys: projectTitle, estimatedTimeline, investmentRange, complexity ("Focused Sprint"|"Production System"|"Enterprise Platform"), architectureLayers (array of 4 {stage, detail}), milestones (array of 3 {phase, duration, deliverables}), riskMitigations (array of 3 strings), recommendedStack (array of strings), executiveSummary (string).\n\nREQUEST:\n${JSON.stringify(payload)}`,
    'You are a pragmatic Generative AI engineer scoping projects around Python, FastAPI, Django, LangGraph, RAG, and OCR.',
    true
  );

  if (geminiJson) {
    try {
      const parsed = JSON.parse(geminiJson);
      if (parsed.projectTitle && Array.isArray(parsed.architectureLayers)) {
        res.json({ ...parsed, engine: 'Gemini 2.5 Flash · Architect' });
        return;
      }
    } catch {
      // Fall through
    }
  }

  res.json(localResult);
});

const distDir = path.join(__dirname, 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

const port = Number(process.env.PORT) || 8080;
const host = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';

app.listen(port, host, () => {
  console.log(`Niraj Kumar AI Portfolio running at http://localhost:${port}`);
});
