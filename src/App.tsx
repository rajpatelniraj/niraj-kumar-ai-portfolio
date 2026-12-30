import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  addDoc,
  collection,
  getDocs,
  query,
  serverTimestamp,
  where,
} from 'firebase/firestore';
import { motion, useScroll, useSpring } from 'framer-motion';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  ExternalLink,
  Mail,
  MapPin,
  Menu,
  Moon,
  Send,
  SlidersHorizontal,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_EXPERIENCE,
  DEFAULT_PROFILE,
  DEFAULT_PROJECTS,
  DEFAULT_RESEARCH_NOTES,
  DEFAULT_SKILLS,
  LEETCODE_URL,
} from '../shared/defaultPortfolio';
import { AdminStudioDrawer } from './components/AdminStudioDrawer';
import { AiSuite, type AiTab } from './components/AiSuite';
import { ProjectModal, ResearchNoteModal } from './components/CaseStudyModal';
import {
  auth,
  db,
  getStandaloneLocalhostUrl,
  handleFirestoreError,
  isEmbeddedPreview,
  OperationType,
  signInWithGoogle,
} from './lib/firebase';
import type {
  ExperienceItem,
  PortfolioProfile,
  ProjectItem,
  ResearchNoteItem,
  SkillItem,
} from './types/portfolio';

export default function App() {
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [studioOpen, setStudioOpen] = useState(false);
  const [authBanner, setAuthBanner] = useState<string>('');
  const [showOpenExternalLink, setShowOpenExternalLink] = useState(false);

  // Portfolio live content (seeded cleanly until owner publishes overrides to cloud DB)
  const [profile, setProfile] = useState<PortfolioProfile>(DEFAULT_PROFILE);
  const [projects, setProjects] = useState<ProjectItem[]>(DEFAULT_PROJECTS);
  const [skills, setSkills] = useState<SkillItem[]>(DEFAULT_SKILLS);
  const [experience, setExperience] = useState<ExperienceItem[]>(DEFAULT_EXPERIENCE);
  const [notes, setNotes] = useState<ResearchNoteItem[]>(DEFAULT_RESEARCH_NOTES);

  // UI filters and modals
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [activeProject, setActiveProject] = useState<ProjectItem | null>(null);
  const [activeNote, setActiveNote] = useState<ResearchNoteItem | null>(null);
  const [aiTab, setAiTab] = useState<AiTab>('assistant');
  const [queuedPrompt, setQueuedPrompt] = useState<string | null>(null);

  // Contact form state
  const [senderName, setSenderName] = useState('');
  const [senderEmail, setSenderEmail] = useState('');
  const [company, setCompany] = useState('');
  const [projectType, setProjectType] = useState('Advisory / Architecture');
  const [budgetRange, setBudgetRange] = useState('Flexible / Let’s discuss');
  const [message, setMessage] = useState('');
  const [inquiryBusy, setInquiryBusy] = useState(false);
  const [inquiryStatus, setInquiryStatus] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 140,
    damping: 26,
    restDelta: 0.001,
  });

  // Theme application
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#121110' : '#f6f2ea');
    }
  }, [theme]);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        if (!senderName && nextUser.displayName) setSenderName(nextUser.displayName);
        if (!senderEmail && nextUser.email) setSenderEmail(nextUser.email);
      }
    });
    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Load public portfolio content (strictly filtered by isPublic == true)
  useEffect(() => {
    let active = true;
    async function loadPublicContent() {
      try {
        const [profSnap, projSnap, skillSnap, expSnap, noteSnap] = await Promise.all([
          getDocs(query(collection(db, 'portfolio_profile'), where('isPublic', '==', true))),
          getDocs(query(collection(db, 'projects'), where('isPublic', '==', true))),
          getDocs(query(collection(db, 'skills'), where('isPublic', '==', true))),
          getDocs(query(collection(db, 'experience'), where('isPublic', '==', true))),
          getDocs(query(collection(db, 'research_notes'), where('isPublic', '==', true))),
        ]);
        if (!active) return;

        if (!profSnap.empty) {
          setProfile({ id: profSnap.docs[0].id, ...profSnap.docs[0].data() } as PortfolioProfile);
        }
        if (!projSnap.empty) {
          const list = projSnap.docs
            .map((d) => ({ id: d.id, ...d.data() } as ProjectItem))
            .sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
          setProjects(list);
        }
        if (!skillSnap.empty) {
          const list = skillSnap.docs
            .map((d) => ({ id: d.id, ...d.data() } as SkillItem))
            .sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
          setSkills(list);
        }
        if (!expSnap.empty) {
          const list = expSnap.docs
            .map((d) => ({ id: d.id, ...d.data() } as ExperienceItem))
            .sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
          setExperience(list);
        }
        if (!noteSnap.empty) {
          const list = noteSnap.docs.map(
            (d) => ({ id: d.id, ...d.data() } as ResearchNoteItem)
          );
          setNotes(list);
        }
      } catch {
        // Public showcase gracefully falls back to bundled editorial defaults before rules release/seed
      }
    }
    void loadPublicContent();
    return () => {
      active = false;
    };
  }, [studioOpen]);

  const categories = useMemo(() => {
    const uniq = Array.from(new Set(projects.map((p) => p.category)));
    return ['All', ...uniq];
  }, [projects]);

  const filteredProjects = useMemo(() => {
    if (selectedCategory === 'All') return projects;
    return projects.filter((p) => p.category === selectedCategory);
  }, [projects, selectedCategory]);

  const groupedSkills = useMemo(() => {
    const groups: Record<string, SkillItem[]> = {};
    for (const sk of skills) {
      groups[sk.category] = groups[sk.category] || [];
      groups[sk.category].push(sk);
    }
    return Object.entries(groups);
  }, [skills]);

  async function handleGoogleSignIn() {
    setAuthBanner('');
    setShowOpenExternalLink(false);
    const res = await signInWithGoogle();
    if (res.user) {
      setStudioOpen(true);
      return;
    }
    if (res.needsExternalBrowser || isEmbeddedPreview()) {
      setShowOpenExternalLink(true);
    }
    if (res.errorMessage) {
      setAuthBanner(res.errorMessage);
    }
  }

  function jumpToAiAssistant(projectTitle: string) {
    setQueuedPrompt(`Tell me more about the architecture and metrics of ${projectTitle}.`);
    setAiTab('assistant');
    document.getElementById('ai-suite')?.scrollIntoView({ behavior: 'smooth' });
  }

  function handleScopeToContact(summary: string, type: string, budget: string) {
    setProjectType(type);
    setBudgetRange(budget);
    setMessage(summary);
    document.getElementById('contact')?.scrollIntoView({ behavior: 'smooth' });
  }

  async function handleInquirySubmit(e: React.FormEvent) {
    e.preventDefault();
    setInquiryStatus(null);
    if (!senderName.trim() || !senderEmail.trim() || !projectType.trim() || !message.trim()) {
      setInquiryStatus({
        kind: 'err',
        text: 'Please fill in your name, email, engagement type, and project message.',
      });
      return;
    }

    let currentUser = auth.currentUser;
    if (!currentUser) {
      const authRes = await signInWithGoogle();
      if (!authRes.user) {
        if (authRes.needsExternalBrowser) setShowOpenExternalLink(true);
        setInquiryStatus({
          kind: 'err',
          text: authRes.errorMessage || 'Please sign in with Google to submit your inquiry.',
        });
        return;
      }
      currentUser = authRes.user;
    }

    if (!currentUser.email) {
      setInquiryStatus({
        kind: 'err',
        text: 'A verified Google account email is required to send an inquiry.',
      });
      return;
    }

    setInquiryBusy(true);
    try {
      await addDoc(collection(db, 'inquiries'), {
        ownerId: currentUser.uid,
        authEmail: currentUser.email,
        senderName: senderName.trim().slice(0, 100),
        senderEmail: senderEmail.trim().slice(0, 160),
        company: company.trim().slice(0, 120),
        projectType: projectType.trim().slice(0, 80),
        budgetRange: budgetRange.trim().slice(0, 80),
        message: message.trim().slice(0, 2500),
        status: 'new',
        createdAt: serverTimestamp(),
      });
      setMessage('');
      setCompany('');
      setInquiryStatus({
        kind: 'ok',
        text: 'Inquiry sent successfully! You can track it inside your Saved Workspace.',
      });
    } catch (err) {
      setInquiryStatus({
        kind: 'err',
        text: 'Could not send inquiry right now. Please try again shortly.',
      });
      handleFirestoreError(err, OperationType.CREATE, 'inquiries');
    } finally {
      setInquiryBusy(false);
    }
  }

  const initials = profile.fullName
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const navItems = [
    { label: 'AI Studio', href: '#ai-suite' },
    { label: 'Projects', href: '#work' },
    { label: 'Skills', href: '#capabilities' },
    { label: 'Experience', href: '#experience' },
    { label: 'Education', href: '#notes' },
    { label: 'Contact', href: '#contact' },
  ];

  return (
    <>
      <div className="ambient-canvas" aria-hidden="true" />
      <motion.div className="scroll-progress" style={{ scaleX: smoothProgress }} />

      <div className="app-shell">
        {/* Header */}
        <header className="site-header">
          <div className="container nav-inner">
            <a href="#top" className="brand-mark" aria-label={profile.fullName}>
              <span className="brand-monogram">{initials}</span>
              <span>{profile.fullName}</span>
            </a>

            <nav className="nav-links" aria-label="Primary navigation">
              {navItems.map((item) => (
                <a key={item.href} href={item.href} className="nav-link">
                  {item.label}
                </a>
              ))}
            </nav>

            <div className="nav-actions">
              <button
                id="btn-theme-toggle"
                type="button"
                className="icon-btn"
                aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
                onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
              >
                {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
              </button>

              <button
                id="btn-open-studio"
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setStudioOpen(true)}
              >
                <SlidersHorizontal size={14} />
                <span className="nav-sign-label">
                  {user ? 'Studio' : 'Workspace'}
                </span>
              </button>

              <button
                type="button"
                className="icon-btn mobile-menu-btn"
                aria-label="Toggle menu"
                onClick={() => setMobileMenuOpen((v) => !v)}
              >
                {mobileMenuOpen ? <X size={18} /> : <Menu size={18} />}
              </button>
            </div>
          </div>

          {mobileMenuOpen && (
            <div className="mobile-nav-sheet">
              {navItems.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  className="nav-link"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  {item.label}
                </a>
              ))}
            </div>
          )}
        </header>

        {/* Auth Fallback Banner (for sandboxed preview iframes or blocked popups) */}
        {authBanner && (
          <div className="container" style={{ paddingTop: '1rem' }}>
            <div
              className="notice-banner"
              role="alert"
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '0.75rem',
              }}
            >
              <span>{authBanner}</span>
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                {showOpenExternalLink && (
                  <a
                    href={getStandaloneLocalhostUrl()}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-primary btn-sm"
                  >
                    Open in Browser to Sign In <ExternalLink size={13} />
                  </a>
                )}
                <button
                  type="button"
                  className="icon-btn"
                  style={{ width: 30, height: 30 }}
                  onClick={() => setAuthBanner('')}
                  aria-label="Dismiss notice"
                >
                  <X size={14} />
                </button>
              </div>
            </div>
          </div>
        )}

        <main id="top">
          {/* HERO */}
          <section className="hero-section">
            <div className="container hero-grid">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
              >
                <div className="hero-meta-row">
                  <span>
                    <MapPin size={13} /> {profile.location}
                  </span>
                  <span>{profile.availability}</span>
                </div>

                <h1 className="serif-title h1-hero">
                  Generative AI Agents,<br />
                  <em>Built for Real Workflows.</em>
                </h1>

                <p className="hero-tagline">{profile.tagline}</p>

                <div className="hero-cta-row">
                  <a
                    href="#ai-suite"
                    className="btn btn-primary"
                    onClick={() => setAiTab('assistant')}
                  >
                    <Sparkles size={15} /> Launch AI Assistant
                  </a>
                  <a href="#work" className="btn btn-secondary">
                    Explore Projects <ArrowRight size={15} />
                  </a>
                  <a
                    href="#ai-suite"
                    className="btn btn-ghost"
                    onClick={() => setAiTab('jd')}
                  >
                    Match a Job Description
                  </a>
                </div>

                <div className="hero-metrics">
                  <div>
                    <span className="metric-value">{projects.length}</span>
                    <span className="metric-label">AI Projects Built</span>
                  </div>
                  <div>
                    <span className="metric-value">96%</span>
                    <span className="metric-label">Email Time Saved (GAIL)</span>
                  </div>
                  <div>
                    <span className="metric-value">8.73</span>
                    <span className="metric-label">B.Tech CGPA (RGPV)</span>
                  </div>
                </div>
              </motion.div>

              <motion.div
                className="hero-portrait-frame"
                initial={{ opacity: 0, y: 24, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.72, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
              >
                <img
                  src={profile.portraitUrl || '/images/portrait.jpg'}
                  alt={`${profile.fullName} — ${profile.roleTitle}`}
                />
                <div className="portrait-caption">
                  <div>
                    <strong>{profile.fullName}</strong>
                    <span>{profile.roleTitle}</span>
                  </div>
                </div>
              </motion.div>
            </div>
          </section>

          {/* INTERACTIVE AI SUITE */}
          <section id="ai-suite" className="section">
            <div className="container">
              <div className="section-header">
                <div>
                  <span className="eyebrow">01 · Interactive AI Suite</span>
                  <h2 className="serif-title h2-section">
                    Evaluate Fit, Ask Questions, or Scope a Build
                  </h2>
                </div>
                <p className="lead-copy" style={{ maxWidth: '46ch' }}>
                  Three live tools grounded directly in published case studies, technical competencies, and career outcomes.
                </p>
              </div>

              <AiSuite
                profileName={profile.fullName}
                activeTab={aiTab}
                onTabChange={setAiTab}
                queuedPrompt={queuedPrompt}
                onClearQueuedPrompt={() => setQueuedPrompt(null)}
                onSendScopeToContact={handleScopeToContact}
                onRequireExternalBrowserNotice={(msg) => {
                  setAuthBanner(msg);
                  setShowOpenExternalLink(true);
                }}
              />
            </div>
          </section>

          {/* SELECTED WORK */}
          <section id="work" className="section">
            <div className="container">
              <div className="section-header">
                <div>
                  <span className="eyebrow">02 · Selected Work</span>
                  <h2 className="serif-title h2-section">Shipped Case Studies</h2>
                </div>

                <div className="filter-row" role="group" aria-label="Filter projects by category">
                  {categories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      className={`filter-pill ${selectedCategory === cat ? 'active' : ''}`}
                      onClick={() => setSelectedCategory(cat)}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              <div className="projects-grid">
                {filteredProjects.map((project, idx) => (
                  <motion.article
                    key={project.id}
                    className="project-card"
                    initial={{ opacity: 0, y: 18 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.15 }}
                    transition={{ duration: 0.45, delay: Math.min(idx * 0.06, 0.25) }}
                    onClick={() => setActiveProject(project)}
                  >
                    <div className="project-image-wrap">
                      <img
                        src={project.imageUrl || '/images/rag-engine.jpg'}
                        alt={project.title}
                        loading="lazy"
                      />
                    </div>
                    <div className="project-card-body">
                      <div className="project-meta">
                        <span>{project.category}</span>
                        <span>{project.year}</span>
                      </div>
                      <h3 className="project-title">{project.title}</h3>
                      <p className="project-summary">{project.summary}</p>
                      <div className="project-impact-line">{project.impactMetric}</div>
                      <div className="tech-list">
                        {project.techStack.slice(0, 4).map((tech) => (
                          <span key={tech} className="tech-chip">
                            {tech}
                          </span>
                        ))}
                        {project.techStack.length > 4 && (
                          <span className="tech-chip">+{project.techStack.length - 4}</span>
                        )}
                      </div>
                    </div>
                  </motion.article>
                ))}
              </div>
            </div>
          </section>

          {/* TECHNICAL CAPABILITIES */}
          <section id="capabilities" className="section">
            <div className="container">
              <div className="section-header">
                <div>
                  <span className="eyebrow">03 · Technical Depth</span>
                  <h2 className="serif-title h2-section">Capabilities &amp; Craft</h2>
                </div>
                <p className="lead-copy" style={{ maxWidth: '48ch' }}>
                  {profile.bio}
                </p>
              </div>

              <div className="skills-columns">
                {groupedSkills.map(([category, items]) => (
                  <div key={category} className="skill-group">
                    <h3>{category}</h3>
                    {items.map((skill) => (
                      <div key={skill.id} className="skill-item">
                        <div className="skill-row-top">
                          <span>{skill.name}</span>
                          <span>
                            {skill.years}y · {skill.proficiency}%
                          </span>
                        </div>
                        {skill.highlight && (
                          <p className="skill-highlight">{skill.highlight}</p>
                        )}
                        <div className="score-bar-track">
                          <motion.div
                            className="score-bar-fill"
                            initial={{ width: 0 }}
                            whileInView={{ width: `${skill.proficiency}%` }}
                            viewport={{ once: true }}
                            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* EXPERIENCE TIMELINE */}
          <section id="experience" className="section">
            <div className="container">
              <div className="section-header">
                <div>
                  <span className="eyebrow">04 · Experience</span>
                  <h2 className="serif-title h2-section">Career Trajectory</h2>
                </div>
              </div>

              <div className="timeline-list">
                {experience.map((item) => (
                  <motion.div
                    key={item.id}
                    className="timeline-row"
                    initial={{ opacity: 0, y: 16 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.2 }}
                    transition={{ duration: 0.4 }}
                  >
                    <div>
                      <div className="timeline-period">{item.period}</div>
                      {item.location && (
                        <div className="timeline-location">{item.location}</div>
                      )}
                    </div>
                    <div>
                      <h3 className="timeline-role">{item.role}</h3>
                      <div className="timeline-org">{item.organization}</div>
                      <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.94rem' }}>
                        {item.summary}
                      </p>
                      <ul className="timeline-bullets">
                        {item.achievements.map((ach, i) => (
                          <li key={i}>{ach}</li>
                        ))}
                      </ul>
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>
          </section>

          {/* EDUCATION & CERTIFICATIONS */}
          <section id="notes" className="section">
            <div className="container">
              <div className="section-header">
                <div>
                  <span className="eyebrow">05 · Education &amp; Credentials</span>
                  <h2 className="serif-title h2-section">Education &amp; Certifications</h2>
                </div>
              </div>

              <div className="notes-grid">
                {notes.map((note) => (
                  <button
                    key={note.id}
                    type="button"
                    className="note-card"
                    onClick={() => setActiveNote(note)}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        fontFamily: 'var(--font-mono)',
                        fontSize: '0.71rem',
                        color: 'var(--accent)',
                      }}
                    >
                      <span>{note.topic}</span>
                      <span style={{ color: 'var(--text-muted)' }}>
                        {note.publishedDate}
                      </span>
                    </div>
                    <h3 className="note-title">{note.title}</h3>
                    <p style={{ margin: '0 0 1rem', fontSize: '0.89rem', color: 'var(--text-secondary)', flex: 1 }}>
                      {note.excerpt}
                    </p>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.4rem',
                        fontSize: '0.82rem',
                        fontWeight: 500,
                      }}
                    >
                      <BookOpen size={14} /> View details · {note.readTime}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* CONTACT */}
          <section id="contact" className="section">
            <div className="container contact-grid">
              <div>
                <span className="eyebrow">06 · Start a Conversation</span>
                <h2 className="serif-title h2-section" style={{ marginBottom: '1rem' }}>
                  Let’s Build Something Reliable
                </h2>
                <p className="lead-copy" style={{ marginBottom: '1.8rem' }}>
                  Hiring for Generative AI / Python / FastAPI / LangGraph roles, or scoping a multilingual search, OCR, or agent workflow? Send a quick brief below.
                </p>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem', fontSize: '0.92rem', color: 'var(--text-secondary)' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.55rem' }}>
                    <Mail size={16} color="var(--accent)" /> Verified inquiry form (Bihar, India · Open to remote)
                  </span>
                  <a
                    href={profile.githubUrl}
                    target="_blank"
                    rel="noreferrer"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '0.55rem' }}
                  >
                    GitHub (@rajpatelniraj) <ArrowUpRight size={14} />
                  </a>
                  <a
                    href={profile.linkedinUrl}
                    target="_blank"
                    rel="noreferrer"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '0.55rem' }}
                  >
                    LinkedIn (/in/nirajkumarpatel) <ArrowUpRight size={14} />
                  </a>
                  <a
                    href={LEETCODE_URL}
                    target="_blank"
                    rel="noreferrer"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '0.55rem' }}
                  >
                    LeetCode (@rajpatelniraj3) <ArrowUpRight size={14} />
                  </a>
                </div>
              </div>

              <div className="contact-card">
                <form className="form-stack" onSubmit={(e) => void handleInquirySubmit(e)}>
                  <div className="field-row">
                    <div className="field-group">
                      <label htmlFor="contact-name">Your Name</label>
                      <input
                        id="contact-name"
                        className="text-input"
                        required
                        maxLength={100}
                        value={senderName}
                        onChange={(e) => setSenderName(e.target.value)}
                        placeholder="Priya Sharma"
                      />
                    </div>
                    <div className="field-group">
                      <label htmlFor="contact-email">Email</label>
                      <input
                        id="contact-email"
                        type="email"
                        className="text-input"
                        required
                        maxLength={160}
                        value={senderEmail}
                        onChange={(e) => setSenderEmail(e.target.value)}
                        placeholder="priya@company.com"
                      />
                    </div>
                  </div>

                  <div className="field-row">
                    <div className="field-group">
                      <label htmlFor="contact-type">Engagement Type</label>
                      <input
                        id="contact-type"
                        className="text-input"
                        required
                        maxLength={80}
                        value={projectType}
                        onChange={(e) => setProjectType(e.target.value)}
                      />
                    </div>
                    <div className="field-group">
                      <label htmlFor="contact-budget">Budget / Role Level</label>
                      <input
                        id="contact-budget"
                        className="text-input"
                        maxLength={80}
                        value={budgetRange}
                        onChange={(e) => setBudgetRange(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="field-group">
                    <label htmlFor="contact-company">Organization (optional)</label>
                    <input
                      id="contact-company"
                      className="text-input"
                      maxLength={120}
                      value={company}
                      onChange={(e) => setCompany(e.target.value)}
                      placeholder="Acme Labs"
                    />
                  </div>

                  <div className="field-group">
                    <label htmlFor="contact-message">Project Brief or Role Details</label>
                    <textarea
                      id="contact-message"
                      className="textarea-input"
                      rows={5}
                      required
                      maxLength={2500}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Share your goals, timeline, and what success looks like..."
                    />
                  </div>

                  {inquiryStatus && (
                    <div
                      className={`notice-banner ${inquiryStatus.kind === 'ok' ? 'success' : 'error'}`}
                      role="status"
                    >
                      {inquiryStatus.text}
                    </div>
                  )}

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
                    <button
                      id="btn-submit-inquiry"
                      type="submit"
                      className="btn btn-primary"
                      disabled={inquiryBusy}
                    >
                      <Send size={15} />
                      {inquiryBusy
                        ? 'Sending...'
                        : user
                          ? 'Send Inquiry'
                          : 'Sign in with Google & Send'}
                    </button>
                    {!user && (
                      <span style={{ fontSize: '0.79rem', color: 'var(--text-muted)' }}>
                        Sign in protects submissions and lets you track replies.
                      </span>
                    )}
                  </div>
                </form>
              </div>
            </div>
          </section>
        </main>

        <footer className="site-footer">
          <div className="container footer-inner">
            <span>
              © {new Date().getFullYear()} {profile.fullName} · {profile.roleTitle}
            </span>
            <div style={{ display: 'flex', gap: '1.1rem', alignItems: 'center' }}>
              <a href="#ai-suite">AI Tools</a>
              <a href="#work">Case Studies</a>
              <button
                type="button"
                style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: 'inherit' }}
                onClick={() => setStudioOpen(true)}
              >
                Admin Studio
              </button>
            </div>
          </div>
        </footer>

        {/* Modals & Drawers */}
        <ProjectModal
          project={activeProject}
          onClose={() => setActiveProject(null)}
          onAskAboutProject={jumpToAiAssistant}
        />

        <ResearchNoteModal
          note={activeNote}
          onClose={() => setActiveNote(null)}
        />

        <AdminStudioDrawer
          open={studioOpen}
          user={user}
          onClose={() => setStudioOpen(false)}
          onSignIn={() => void handleGoogleSignIn()}
          profile={profile}
          projects={projects}
          skills={skills}
          experience={experience}
          notes={notes}
        />
      </div>
    </>
  );
}
