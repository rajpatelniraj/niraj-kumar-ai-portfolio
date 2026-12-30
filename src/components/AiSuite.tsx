import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BookmarkCheck,
  BookmarkPlus,
  Compass,
  FileSearch,
  MessageSquare,
  Send,
  Sparkles,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
} from '../lib/firebase';
import type {
  ChatMessage,
  JdAnalysisResult,
  ScopeEstimateResult,
} from '../types/portfolio';
import { RichText } from './RichText';

export type AiTab = 'assistant' | 'jd' | 'scope';

interface AiSuiteProps {
  profileName: string;
  activeTab: AiTab;
  onTabChange: (tab: AiTab) => void;
  queuedPrompt: string | null;
  onClearQueuedPrompt: () => void;
  onSendScopeToContact: (summary: string, projectType: string, budget: string) => void;
  onRequireExternalBrowserNotice: (msg: string) => void;
}

const SAMPLE_JDS = [
  {
    label: 'Generative AI Engineer (LangGraph)',
    text: `Generative AI Engineer (Python, FastAPI, LangGraph)\nWe are looking for an engineer to build multi-step AI agent workflows, multilingual RAG pipelines (Hindi/English), OCR document intelligence tools, and reliable REST APIs.\n\nRequirements:\n- Strong Python, FastAPI, SQL, and JavaScript experience\n- Hands-on experience with LangGraph, LangChain, RAG, Hugging Face, or Ollama\n- Document parsing / OCR (PyMuPDF, PDF.js, Tesseract.js, PDFium)\n- Familiarity with MySQL, MongoDB, ChromaDB, Docker, Git, and CI/CD`,
  },
  {
    label: 'Full-Stack Python / Django AI Dev',
    text: `Full-Stack AI Developer (Python, Django, FastAPI)\nDesign multi-tenant web applications with role-based access control (RBAC) and integrate LLM-powered study, summarization, and search workflows.\n\nRequirements:\n- Python, Django, FastAPI, REST APIs, JavaScript\n- Relational & NoSQL databases (MySQL, MongoDB) and vector stores (ChromaDB)\n- Experience writing automated tests and deploying with Docker/CI-CD`,
  },
];

export function AiSuite({
  profileName,
  activeTab,
  onTabChange,
  queuedPrompt,
  onClearQueuedPrompt,
  onSendScopeToContact,
  onRequireExternalBrowserNotice,
}: AiSuiteProps) {
  const firstName = profileName.split(' ')[0] || 'Niraj';

  // Assistant state
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content: `Hello — I'm ${firstName}'s interactive AI portfolio guide. Ask about **SarkariSaathi**, **BuildWise**, **LifeAdmin**, **EduPilot**, industrial automation at **GAIL (India) Limited**, skills, education, or certifications.`,
      suggestions: [
        'Tell me about SarkariSaathi and multilingual search',
        'What did Niraj automate at GAIL (India) Limited?',
        'Summarize BuildWise and LifeAdmin test results',
        'Show education, RGPV CGPA, and certifications',
      ],
      engine: 'Grounded Retrieval Engine',
      timestamp: 'Ready',
    },
  ]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const streamRef = useRef<HTMLDivElement | null>(null);

  // JD Analyzer state
  const [jdText, setJdText] = useState('');
  const [jdLoading, setJdLoading] = useState(false);
  const [jdResult, setJdResult] = useState<JdAnalysisResult | null>(null);
  const [jdError, setJdError] = useState('');
  const [jdSaved, setJdSaved] = useState(false);

  // Scope Estimator state
  const [projectType, setProjectType] = useState('Multilingual RAG / Scheme Assistant');
  const [scale, setScale] = useState('MVP / Pilot');
  const [timeline, setTimeline] = useState('4–6 weeks (Sprint)');
  const [dataReadiness, setDataReadiness] = useState('Partially structured');
  const [goal, setGoal] = useState('');
  const [scopeLoading, setScopeLoading] = useState(false);
  const [scopeResult, setScopeResult] = useState<ScopeEstimateResult | null>(null);
  const [scopeSaved, setScopeSaved] = useState(false);

  useEffect(() => {
    if (streamRef.current) {
      streamRef.current.scrollTop = streamRef.current.scrollHeight;
    }
  }, [messages, chatLoading]);

  async function sendChatMessage(override?: string) {
    const query = (override ?? chatInput).trim();
    if (!query || chatLoading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: query,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    setMessages((prev) => [...prev, userMsg]);
    setChatInput('');
    setChatLoading(true);

    try {
      const resp = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: query }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Assistant request failed.');

      const botMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: data.reply,
        citations: data.citations || [],
        suggestions: data.suggestions || [],
        engine: data.engine,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, botMsg]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          content:
            err instanceof Error
              ? `Sorry, I ran into an issue: ${err.message}`
              : 'Unable to reach the assistant right now. Please try again.',
          timestamp: 'Notice',
        },
      ]);
    } finally {
      setChatLoading(false);
    }
  }

  useEffect(() => {
    if (queuedPrompt) {
      onTabChange('assistant');
      void sendChatMessage(queuedPrompt);
      onClearQueuedPrompt();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queuedPrompt]);

  async function handleAnalyzeJd() {
    if (jdText.trim().length < 30) {
      setJdError('Paste at least a short role description (30+ characters).');
      return;
    }
    setJdError('');
    setJdSaved(false);
    setJdLoading(true);
    try {
      const resp = await fetch('/api/ai/analyze-jd', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jobDescription: jdText }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Could not analyze job description.');
      setJdResult(data);
    } catch (err) {
      setJdError(err instanceof Error ? err.message : 'Analysis failed.');
    } finally {
      setJdLoading(false);
    }
  }

  async function handleSaveAnalysis(
    kind: 'jd_fit' | 'scope_estimate',
    title: string,
    score: number | undefined,
    inputSummary: string,
    resultSummary: string,
    tags: string[]
  ) {
    let user = auth.currentUser;
    if (!user) {
      const authRes = await signInWithGoogle();
      if (!authRes.user) {
        if (authRes.errorMessage) onRequireExternalBrowserNotice(authRes.errorMessage);
        return;
      }
      user = authRes.user;
    }

    try {
      await addDoc(collection(db, 'ai_analyses'), {
        ownerId: user.uid,
        kind,
        title: title.slice(0, 155),
        score: typeof score === 'number' ? score : 0,
        inputSummary: inputSummary.slice(0, 1450),
        resultSummary: resultSummary.slice(0, 2900),
        tagsText: tags.join(', ').slice(0, 500),
        createdAt: serverTimestamp(),
      });
      if (kind === 'jd_fit') setJdSaved(true);
      else setScopeSaved(true);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'ai_analyses');
    }
  }

  async function handleEstimateScope() {
    setScopeSaved(false);
    setScopeLoading(true);
    try {
      const resp = await fetch('/api/ai/estimate-scope', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectType, scale, timeline, dataReadiness, goal }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Scope estimation failed.');
      setScopeResult(data);
    } catch (err) {
      console.error(err);
    } finally {
      setScopeLoading(false);
    }
  }

  const latestSuggestions =
    [...messages].reverse().find((m) => m.role === 'assistant' && m.suggestions?.length)
      ?.suggestions || [];

  return (
    <div className="ai-suite-shell">
      <div className="ai-tabs-bar" role="tablist" aria-label="AI Interactive Tools">
        <button
          id="tab-ai-assistant"
          type="button"
          role="tab"
          aria-selected={activeTab === 'assistant'}
          className={`ai-tab-btn ${activeTab === 'assistant' ? 'active' : ''}`}
          onClick={() => onTabChange('assistant')}
        >
          <MessageSquare size={15} /> AI Portfolio Assistant
        </button>
        <button
          id="tab-ai-jd"
          type="button"
          role="tab"
          aria-selected={activeTab === 'jd'}
          className={`ai-tab-btn ${activeTab === 'jd' ? 'active' : ''}`}
          onClick={() => onTabChange('jd')}
        >
          <FileSearch size={15} /> JD Fit Analyzer
        </button>
        <button
          id="tab-ai-scope"
          type="button"
          role="tab"
          aria-selected={activeTab === 'scope'}
          className={`ai-tab-btn ${activeTab === 'scope' ? 'active' : ''}`}
          onClick={() => onTabChange('scope')}
        >
          <Compass size={15} /> Project Scope Estimator
        </button>
      </div>

      <div className="ai-panel-body">
        {activeTab === 'assistant' && (
          <motion.div
            key="assistant"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
            className="chat-layout"
          >
            <div>
              <div className="chat-stream" ref={streamRef} aria-live="polite">
                {messages.map((msg) => (
                  <div key={msg.id} className={`chat-bubble ${msg.role}`}>
                    {msg.role === 'assistant' && (
                      <div className="chat-bubble-meta">
                        <Sparkles size={12} color="var(--accent)" />
                        <span>{msg.engine || 'Portfolio Guide'}</span>
                        <span>· {msg.timestamp}</span>
                      </div>
                    )}
                    <RichText text={msg.content} />
                    {msg.citations && msg.citations.length > 0 && (
                      <div className="chat-citations">
                        {msg.citations.map((c, idx) => (
                          <span key={idx} className="citation-tag">
                            {c.type}: {c.title}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}

                {chatLoading && (
                  <div className="chat-bubble assistant">
                    <div className="typing-dots" aria-label="Thinking">
                      <span />
                      <span />
                      <span />
                    </div>
                  </div>
                )}
              </div>

              <form
                className="chat-input-bar"
                onSubmit={(e) => {
                  e.preventDefault();
                  void sendChatMessage();
                }}
              >
                <input
                  id="ai-chat-input"
                  className="text-input"
                  type="text"
                  placeholder="Ask about RAG systems, metrics, tech stack, or availability..."
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                />
                <button
                  id="ai-chat-send"
                  type="submit"
                  className="btn btn-primary"
                  disabled={chatLoading || !chatInput.trim()}
                >
                  <Send size={15} /> Ask
                </button>
              </form>
            </div>

            <aside className="chat-sidebar">
              <h4>Suggested Questions</h4>
              {latestSuggestions.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  className="prompt-chip"
                  onClick={() => void sendChatMessage(prompt)}
                >
                  {prompt}
                </button>
              ))}
              <div style={{ marginTop: '0.75rem', paddingTop: '0.85rem', borderTop: '1px solid var(--border)' }}>
                <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: 0 }}>
                  Responses are grounded directly in live published case studies, skills, experience entries, and research notes.
                </p>
              </div>
            </aside>
          </motion.div>
        )}

        {activeTab === 'jd' && (
          <motion.div
            key="jd"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
            className="ai-split-grid"
          >
            <div className="form-stack">
              <div>
                <h3 className="serif-title" style={{ fontSize: '1.65rem', marginBottom: '0.35rem' }}>
                  Match a Job Description
                </h3>
                <p style={{ fontSize: '0.89rem', color: 'var(--text-secondary)', margin: 0 }}>
                  Paste a role description to compute a weighted alignment score, evidence-backed skills, potential gaps, and a tailored pitch.
                </p>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
                {SAMPLE_JDS.map((sample) => (
                  <button
                    key={sample.label}
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => {
                      setJdText(sample.text);
                      setJdError('');
                    }}
                  >
                    Load: {sample.label}
                  </button>
                ))}
              </div>

              <div className="field-group">
                <label htmlFor="jd-textarea">Job Description</label>
                <textarea
                  id="jd-textarea"
                  className="textarea-input"
                  rows={8}
                  placeholder="Paste responsibilities, required ML/AI skills, years of experience, and tech stack..."
                  value={jdText}
                  onChange={(e) => setJdText(e.target.value)}
                />
              </div>

              {jdError && <div className="notice-banner error" role="alert">{jdError}</div>}

              <button
                id="btn-analyze-jd"
                type="button"
                className="btn btn-primary"
                onClick={handleAnalyzeJd}
                disabled={jdLoading}
              >
                <Sparkles size={15} /> {jdLoading ? 'Analyzing Role Fit...' : 'Analyze Role Fit'}
              </button>
            </div>

            <div className="result-surface">
              {!jdResult ? (
                <div style={{ minHeight: 280, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', textAlign: 'center', color: 'var(--text-muted)', padding: '1rem' }}>
                  <FileSearch size={32} strokeWidth={1.3} style={{ marginBottom: '0.8rem', color: 'var(--accent)' }} />
                  <p style={{ margin: 0, maxWidth: '34ch', fontSize: '0.9rem' }}>
                    Run an analysis on the left to inspect match percentage, matched competencies, gap mitigations, and top supporting case studies.
                  </p>
                </div>
              ) : (
                <div>
                  <div className="score-header">
                    <div>
                      <span className="status-tag positive">{jdResult.verdict}</span>
                      <div style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', marginTop: '0.4rem' }}>
                        {jdResult.roleSummary}
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div className="score-ring-value">{jdResult.overallScore}%</div>
                      <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.67rem', color: 'var(--text-muted)' }}>
                        MATCH SCORE
                      </div>
                    </div>
                  </div>

                  <div className="score-bar-track" style={{ marginBottom: '1.15rem' }}>
                    <div className="score-bar-fill" style={{ width: `${jdResult.overallScore}%` }} />
                  </div>

                  <h4 style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem', letterSpacing: '0.1em', color: 'var(--text-muted)', margin: '0 0 0.5rem' }}>
                    MATCHED STRENGTHS ({jdResult.matchedSkills.length})
                  </h4>
                  <div className="result-list">
                    {jdResult.matchedSkills.map((sk) => (
                      <div key={sk.name} className="result-row">
                        <strong>
                          <span>{sk.name}</span>
                          <span className="status-tag accent">{sk.category}</span>
                        </strong>
                        <p>{sk.evidence}</p>
                      </div>
                    ))}
                  </div>

                  {jdResult.gapAreas.length > 0 && (
                    <>
                      <h4 style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem', letterSpacing: '0.1em', color: 'var(--text-muted)', margin: '0.9rem 0 0.45rem' }}>
                        GAP MITIGATION NOTES
                      </h4>
                      <div className="result-list">
                        {jdResult.gapAreas.map((gap) => (
                          <div key={gap.name} className="result-row">
                            <strong>{gap.name}</strong>
                            <p>{gap.mitigation}</p>
                          </div>
                        ))}
                      </div>
                    </>
                  )}

                  <div style={{ marginTop: '1rem', padding: '0.85rem', borderRadius: 'var(--radius-sm)', background: 'var(--bg-soft)', fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
                    <strong style={{ color: 'var(--text)', display: 'block', marginBottom: '0.2rem' }}>Executive Pitch Summary</strong>
                    {jdResult.pitchSummary}
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem', marginTop: '1rem', alignItems: 'center' }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={jdSaved}
                      onClick={() =>
                        void handleSaveAnalysis(
                          'jd_fit',
                          jdResult.roleSummary,
                          jdResult.overallScore,
                          jdText.slice(0, 800),
                          jdResult.pitchSummary,
                          jdResult.matchedSkills.map((s) => s.name)
                        )
                      }
                    >
                      {jdSaved ? <BookmarkCheck size={14} /> : <BookmarkPlus size={14} />}
                      {jdSaved ? 'Saved to My Workspace' : 'Save Analysis'}
                    </button>
                    <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                      {jdResult.engine}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        )}

        {activeTab === 'scope' && (
          <motion.div
            key="scope"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
            className="ai-split-grid"
          >
            <div className="form-stack">
              <div>
                <h3 className="serif-title" style={{ fontSize: '1.65rem', marginBottom: '0.35rem' }}>
                  AI Project Scope &amp; Estimator
                </h3>
                <p style={{ fontSize: '0.89rem', color: 'var(--text-secondary)', margin: 0 }}>
                  Configure your target AI initiative to generate a phased architecture blueprint, milestone plan, risk notes, and estimated investment range.
                </p>
              </div>

              <div className="field-group">
                <label htmlFor="scope-type">Initiative Type</label>
                <select
                  id="scope-type"
                  className="select-input"
                  value={projectType}
                  onChange={(e) => setProjectType(e.target.value)}
                >
                  <option>Multilingual RAG / Scheme Assistant</option>
                  <option>OCR Quote &amp; Bill Comparison</option>
                  <option>LangGraph Personal Ops Agent</option>
                  <option>Multi-Institute Django AI Portal</option>
                  <option>Excel VBA / Operations Automation</option>
                </select>
              </div>

              <div className="field-row">
                <div className="field-group">
                  <label htmlFor="scope-scale">Deployment Scale</label>
                  <select
                    id="scope-scale"
                    className="select-input"
                    value={scale}
                    onChange={(e) => setScale(e.target.value)}
                  >
                    <option>MVP / Pilot</option>
                    <option>Team / Growth</option>
                    <option>Enterprise Scale</option>
                  </select>
                </div>
                <div className="field-group">
                  <label htmlFor="scope-data">Data Readiness</label>
                  <select
                    id="scope-data"
                    className="select-input"
                    value={dataReadiness}
                    onChange={(e) => setDataReadiness(e.target.value)}
                  >
                    <option>Clean &amp; labeled</option>
                    <option>Partially structured</option>
                    <option>Raw / Unstructured docs</option>
                  </select>
                </div>
              </div>

              <div className="field-group">
                <label htmlFor="scope-timeline">Target Timeline</label>
                <select
                  id="scope-timeline"
                  className="select-input"
                  value={timeline}
                  onChange={(e) => setTimeline(e.target.value)}
                >
                  <option>4–6 weeks (Sprint)</option>
                  <option>6–10 weeks</option>
                  <option>10–14 weeks</option>
                </select>
              </div>

              <div className="field-group">
                <label htmlFor="scope-goal">Primary Goal &amp; Constraints (optional)</label>
                <textarea
                  id="scope-goal"
                  className="textarea-input"
                  rows={4}
                  placeholder="Example: Search 50k PDF contracts with cited answers, SSO access, and under 1s median response time..."
                  value={goal}
                  onChange={(e) => setGoal(e.target.value)}
                />
              </div>

              <button
                id="btn-estimate-scope"
                type="button"
                className="btn btn-primary"
                onClick={handleEstimateScope}
                disabled={scopeLoading}
              >
                <Compass size={15} /> {scopeLoading ? 'Generating Blueprint...' : 'Generate Architecture & Scope'}
              </button>
            </div>

            <div className="result-surface">
              {!scopeResult ? (
                <div style={{ minHeight: 280, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', textAlign: 'center', color: 'var(--text-muted)', padding: '1rem' }}>
                  <Compass size={32} strokeWidth={1.3} style={{ marginBottom: '0.8rem', color: 'var(--accent)' }} />
                  <p style={{ margin: 0, maxWidth: '34ch', fontSize: '0.9rem' }}>
                    Choose your system type and readiness level to produce an actionable architecture roadmap and delivery range.
                  </p>
                </div>
              ) : (
                <div>
                  <div className="score-header">
                    <div>
                      <span className="status-tag accent">{scopeResult.complexity}</span>
                      <h4 className="serif-title" style={{ fontSize: '1.55rem', marginTop: '0.35rem' }}>
                        {scopeResult.projectTitle}
                      </h4>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontFamily: 'var(--font-serif)', fontSize: '1.65rem', color: 'var(--accent)', lineHeight: 1.1 }}>
                        {scopeResult.investmentRange}
                      </div>
                      <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.68rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
                        {scopeResult.estimatedTimeline}
                      </div>
                    </div>
                  </div>

                  <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', margin: '0 0 1rem' }}>
                    {scopeResult.executiveSummary}
                  </p>

                  <h4 style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem', letterSpacing: '0.1em', color: 'var(--text-muted)', margin: '0 0 0.45rem' }}>
                    ARCHITECTURE BLUEPRINT
                  </h4>
                  <div className="result-list">
                    {scopeResult.architectureLayers.map((layer) => (
                      <div key={layer.stage} className="result-row">
                        <strong>{layer.stage}</strong>
                        <p>{layer.detail}</p>
                      </div>
                    ))}
                  </div>

                  <h4 style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem', letterSpacing: '0.1em', color: 'var(--text-muted)', margin: '0.9rem 0 0.45rem' }}>
                    DELIVERY MILESTONES
                  </h4>
                  <div className="result-list">
                    {scopeResult.milestones.map((m) => (
                      <div key={m.phase} className="result-row">
                        <strong>
                          <span>{m.phase}</span>
                          <span className="status-tag">{m.duration}</span>
                        </strong>
                        <p>{m.deliverables}</p>
                      </div>
                    ))}
                  </div>

                  <div className="tech-list" style={{ marginTop: '0.8rem' }}>
                    {scopeResult.recommendedStack.map((t) => (
                      <span key={t} className="tech-chip">{t}</span>
                    ))}
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem', marginTop: '1.1rem' }}>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() =>
                        onSendScopeToContact(
                          `Scope Estimate: ${scopeResult.projectTitle} (${scopeResult.complexity}, ${scopeResult.investmentRange}, ${scopeResult.estimatedTimeline}).\n\nGoal: ${goal || 'Discuss architecture & kickoff milestones.'}`,
                          scopeResult.projectTitle,
                          scopeResult.investmentRange
                        )
                      }
                    >
                      Send as Project Inquiry <ArrowRight size={14} />
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={scopeSaved}
                      onClick={() =>
                        void handleSaveAnalysis(
                          'scope_estimate',
                          scopeResult.projectTitle,
                          0,
                          `${scale} · ${dataReadiness} · ${goal || 'General inquiry'}`,
                          `${scopeResult.investmentRange} (${scopeResult.estimatedTimeline}) — ${scopeResult.executiveSummary}`,
                          scopeResult.recommendedStack
                        )
                      }
                    >
                      {scopeSaved ? <BookmarkCheck size={14} /> : <BookmarkPlus size={14} />}
                      {scopeSaved ? 'Saved' : 'Save Estimate'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}
