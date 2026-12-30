import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { type User } from 'firebase/auth';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Database,
  LogOut,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  DEFAULT_EXPERIENCE,
  DEFAULT_PROFILE,
  DEFAULT_PROJECTS,
  DEFAULT_RESEARCH_NOTES,
  DEFAULT_SKILLS,
  PORTFOLIO_OWNER_EMAIL,
} from '../../shared/defaultPortfolio';
import {
  db,
  handleFirestoreError,
  OperationType,
  signOutUser,
} from '../lib/firebase';
import type {
  AiAnalysisItem,
  ExperienceItem,
  InquiryItem,
  PortfolioProfile,
  ProjectItem,
  ResearchNoteItem,
  SkillItem,
} from '../types/portfolio';

interface AdminStudioDrawerProps {
  open: boolean;
  user: User | null;
  onClose: () => void;
  onSignIn: () => void;
  profile: PortfolioProfile;
  projects: ProjectItem[];
  skills: SkillItem[];
  experience: ExperienceItem[];
  notes: ResearchNoteItem[];
}

type StudioTab = 'workspace' | 'profile' | 'projects' | 'skills' | 'inquiries';

export function AdminStudioDrawer({
  open,
  user,
  onClose,
  onSignIn,
  profile,
  projects,
  skills,
  experience,
  notes,
}: AdminStudioDrawerProps) {
  const isOwner =
    !!user &&
    user.emailVerified === true &&
    user.email?.toLowerCase() === PORTFOLIO_OWNER_EMAIL.toLowerCase();

  const [tab, setTab] = useState<StudioTab>('workspace');
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [busy, setBusy] = useState(false);

  // Authenticated private collections
  const [analyses, setAnalyses] = useState<AiAnalysisItem[]>([]);
  const [inquiries, setInquiries] = useState<InquiryItem[]>([]);

  // Profile editor state
  const [editProfile, setEditProfile] = useState<PortfolioProfile>(profile);

  // New project form state
  const [newProjTitle, setNewProjTitle] = useState('');
  const [newProjCat, setNewProjCat] = useState('AI Agents & RAG');
  const [newProjYear, setNewProjYear] = useState('2025');
  const [newProjMetric, setNewProjMetric] = useState('');
  const [newProjSummary, setNewProjSummary] = useState('');
  const [newProjStack, setNewProjStack] = useState('Python, FastAPI, LangGraph');

  // New skill form state
  const [newSkillName, setNewSkillName] = useState('');
  const [newSkillCat, setNewSkillCat] = useState('Programming');
  const [newSkillProf, setNewSkillProf] = useState(90);
  const [newSkillYears, setNewSkillYears] = useState(3);
  const [newSkillHighlight, setNewSkillHighlight] = useState('');

function toMillis(val: unknown): number {
  if (!val) return 0;
  if (typeof val === 'string') return Date.parse(val) || 0;
  if (typeof (val as { toMillis?: () => number }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  return 0;
}

  useEffect(() => {
    setEditProfile(profile);
  }, [profile]);

  useEffect(() => {
    if (!user) {
      setAnalyses([]);
      setInquiries([]);
      return;
    }

    const qAnalyses = query(
      collection(db, 'ai_analyses'),
      where('ownerId', '==', user.uid)
    );
    const unsubAnalyses = onSnapshot(
      qAnalyses,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...d.data() } as AiAnalysisItem))
          .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
        setAnalyses(list);
      },
      (err) => {
        setErrorMsg('Unable to load saved analyses right now.');
        console.error(err);
      }
    );

    const qInquiries = isOwner
      ? query(collection(db, 'inquiries'))
      : query(collection(db, 'inquiries'), where('ownerId', '==', user.uid));

    const unsubInquiries = onSnapshot(
      qInquiries,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...d.data() } as InquiryItem))
          .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
        setInquiries(list);
      },
      (err) => {
        setErrorMsg('Unable to load inquiries right now.');
        console.error(err);
      }
    );

    return () => {
      unsubAnalyses();
      unsubInquiries();
    };
  }, [user, isOwner]);

  function flash(ok: string) {
    setErrorMsg('');
    setStatusMsg(ok);
    setTimeout(() => setStatusMsg(''), 3500);
  }

  async function seedStarterData() {
    if (!user || !isOwner) return;
    setBusy(true);
    setErrorMsg('');
    try {
      const now = new Date().toISOString();
      await setDoc(doc(db, 'portfolio_profile', 'main'), {
        ownerId: user.uid,
        isPublic: true,
        fullName: DEFAULT_PROFILE.fullName,
        roleTitle: DEFAULT_PROFILE.roleTitle,
        tagline: DEFAULT_PROFILE.tagline,
        bio: DEFAULT_PROFILE.bio,
        location: DEFAULT_PROFILE.location,
        availability: DEFAULT_PROFILE.availability,
        yearsExperience: DEFAULT_PROFILE.yearsExperience,
        modelsDeployed: DEFAULT_PROFILE.modelsDeployed,
        researchNotesCount: DEFAULT_PROFILE.researchNotesCount,
        portraitUrl: DEFAULT_PROFILE.portraitUrl,
        githubUrl: DEFAULT_PROFILE.githubUrl,
        linkedinUrl: DEFAULT_PROFILE.linkedinUrl,
        updatedAt: now,
      });

      await Promise.all([
        ...DEFAULT_PROJECTS.map((p) =>
          setDoc(doc(db, 'projects', p.id), {
            ownerId: user.uid,
            isPublic: true,
            title: p.title,
            slug: p.slug,
            category: p.category,
            year: p.year,
            summary: p.summary,
            challenge: p.challenge,
            solution: p.solution,
            impactMetric: p.impactMetric,
            secondaryMetric: p.secondaryMetric,
            architecture: p.architecture,
            imageUrl: p.imageUrl,
            techStack: p.techStack,
            repoUrl: p.repoUrl,
            liveUrl: p.liveUrl,
            featured: p.featured,
            order: p.order,
            updatedAt: now,
          })
        ),
        ...DEFAULT_SKILLS.map((s) =>
          setDoc(doc(db, 'skills', s.id), {
            ownerId: user.uid,
            isPublic: true,
            name: s.name,
            category: s.category,
            proficiency: s.proficiency,
            years: s.years,
            highlight: s.highlight,
            order: s.order,
            updatedAt: now,
          })
        ),
        ...DEFAULT_EXPERIENCE.map((e) =>
          setDoc(doc(db, 'experience', e.id), {
            ownerId: user.uid,
            isPublic: true,
            role: e.role,
            organization: e.organization,
            period: e.period,
            location: e.location,
            summary: e.summary,
            achievements: e.achievements,
            order: e.order,
            updatedAt: now,
          })
        ),
        ...DEFAULT_RESEARCH_NOTES.map((n) =>
          setDoc(doc(db, 'research_notes', n.id), {
            ownerId: user.uid,
            isPublic: true,
            title: n.title,
            topic: n.topic,
            readTime: n.readTime,
            publishedDate: n.publishedDate,
            excerpt: n.excerpt,
            content: n.content,
            updatedAt: now,
          })
        ),
      ]);

      flash('Starter portfolio published to your live database!');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Seed failed.');
    } finally {
      setBusy(false);
    }
  }

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !isOwner) return;
    setBusy(true);
    setErrorMsg('');
    try {
      await setDoc(doc(db, 'portfolio_profile', 'main'), {
        ownerId: user.uid,
        isPublic: true,
        fullName: editProfile.fullName.trim().slice(0, 100),
        roleTitle: editProfile.roleTitle.trim().slice(0, 140),
        tagline: editProfile.tagline.trim().slice(0, 320),
        bio: editProfile.bio.trim().slice(0, 2000),
        location: editProfile.location.trim().slice(0, 100),
        availability: editProfile.availability.trim().slice(0, 120),
        yearsExperience: Number(editProfile.yearsExperience) || 0,
        modelsDeployed: Number(editProfile.modelsDeployed) || 0,
        researchNotesCount: Number(editProfile.researchNotesCount) || 0,
        portraitUrl: editProfile.portraitUrl || '/images/portrait.jpg',
        githubUrl: editProfile.githubUrl || '',
        linkedinUrl: editProfile.linkedinUrl || '',
        updatedAt: new Date().toISOString(),
      });
      flash('Profile updated live.');
    } catch (err) {
      setErrorMsg('Could not save profile changes. Check field limits and try again.');
      handleFirestoreError(err, OperationType.WRITE, 'portfolio_profile/main');
    } finally {
      setBusy(false);
    }
  }

  async function createProject(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !isOwner || !newProjTitle.trim() || !newProjSummary.trim()) return;
    setBusy(true);
    try {
      const slug = newProjTitle
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 80);
      await addDoc(collection(db, 'projects'), {
        ownerId: user.uid,
        isPublic: true,
        title: newProjTitle.trim(),
        slug: slug || `project-${Date.now()}`,
        category: newProjCat,
        year: newProjYear.trim() || '2026',
        summary: newProjSummary.trim(),
        impactMetric: newProjMetric.trim() || 'Production milestone achieved',
        imageUrl: '/images/rag-engine.jpg',
        techStack: newProjStack
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, 15),
        featured: true,
        order: projects.length + 1,
        updatedAt: new Date().toISOString(),
      });
      setNewProjTitle('');
      setNewProjMetric('');
      setNewProjSummary('');
      flash('New case study added.');
    } catch (err) {
      setErrorMsg('Could not add case study. Please verify field limits.');
      handleFirestoreError(err, OperationType.CREATE, 'projects');
    } finally {
      setBusy(false);
    }
  }

  async function deleteProject(id: string) {
    if (!user || !isOwner) return;
    try {
      await deleteDoc(doc(db, 'projects', id));
      flash('Case study removed.');
    } catch (err) {
      setErrorMsg('Could not delete case study.');
      handleFirestoreError(err, OperationType.DELETE, `projects/${id}`);
    }
  }

  async function createSkill(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !isOwner || !newSkillName.trim()) return;
    setBusy(true);
    setErrorMsg('');
    try {
      await addDoc(collection(db, 'skills'), {
        ownerId: user.uid,
        isPublic: true,
        name: newSkillName.trim().slice(0, 100),
        category: newSkillCat,
        proficiency: Math.min(100, Math.max(10, Number(newSkillProf))),
        years: Math.max(1, Number(newSkillYears)),
        highlight: newSkillHighlight.trim().slice(0, 240),
        order: skills.length + 1,
        updatedAt: new Date().toISOString(),
      });
      setNewSkillName('');
      setNewSkillHighlight('');
      flash('Skill added.');
    } catch (err) {
      setErrorMsg('Could not add skill. Please verify field limits.');
      handleFirestoreError(err, OperationType.CREATE, 'skills');
    } finally {
      setBusy(false);
    }
  }

  async function deleteSkill(id: string) {
    if (!user || !isOwner) return;
    try {
      await deleteDoc(doc(db, 'skills', id));
      flash('Skill deleted.');
    } catch (err) {
      setErrorMsg('Could not delete skill.');
      handleFirestoreError(err, OperationType.DELETE, `skills/${id}`);
    }
  }

  async function deleteAnalysis(id: string) {
    try {
      await deleteDoc(doc(db, 'ai_analyses', id));
      flash('Saved analysis removed.');
    } catch (err) {
      setErrorMsg('Could not remove saved analysis.');
      handleFirestoreError(err, OperationType.DELETE, `ai_analyses/${id}`);
    }
  }

  async function updateInquiryStatus(id: string, status: InquiryItem['status']) {
    if (!isOwner) return;
    try {
      await updateDoc(doc(db, 'inquiries', id), { status });
      flash(`Inquiry marked ${status}.`);
    } catch (err) {
      setErrorMsg('Could not update inquiry status.');
      handleFirestoreError(err, OperationType.UPDATE, `inquiries/${id}`);
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="modal-backdrop"
          style={{ justifyContent: 'flex-end', padding: 0 }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            className="drawer-panel"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Studio Workspace"
          >
            <div className="drawer-header">
              <div>
                <h2 className="serif-title" style={{ fontSize: '1.65rem' }}>
                  {isOwner ? 'Admin CMS Studio' : 'My Saved Workspace'}
                </h2>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  {user ? `Signed in as ${user.email}` : 'Sign in with Google to manage saved AI analyses & portfolio content'}
                </div>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                {user && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => void signOutUser()}
                  >
                    <LogOut size={14} /> Sign Out
                  </button>
                )}
                <button type="button" className="icon-btn" onClick={onClose} aria-label="Close studio">
                  <X size={18} />
                </button>
              </div>
            </div>

            {!user ? (
              <div className="drawer-body" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', gap: '1rem' }}>
                <Database size={36} strokeWidth={1.3} style={{ color: 'var(--accent)' }} />
                <h3 className="serif-title" style={{ fontSize: '2rem' }}>
                  Unlock Dynamic Workspace
                </h3>
                <p style={{ maxWidth: '42ch', color: 'var(--text-secondary)', fontSize: '0.94rem', margin: 0 }}>
                  Sign in with Google to save JD Fit analyses, track your project inquiries, or manage live portfolio projects, skills, and bio if you are the owner.
                </p>
                <button type="button" className="btn btn-primary" onClick={onSignIn}>
                  Sign in with Google
                </button>
              </div>
            ) : (
              <>
                <div className="ai-tabs-bar">
                  <button
                    type="button"
                    className={`ai-tab-btn ${tab === 'workspace' ? 'active' : ''}`}
                    onClick={() => setTab('workspace')}
                  >
                    Saved AI Analyses ({analyses.length})
                  </button>
                  <button
                    type="button"
                    className={`ai-tab-btn ${tab === 'inquiries' ? 'active' : ''}`}
                    onClick={() => setTab('inquiries')}
                  >
                    Inquiries ({inquiries.length})
                  </button>
                  {isOwner && (
                    <>
                      <button
                        type="button"
                        className={`ai-tab-btn ${tab === 'profile' ? 'active' : ''}`}
                        onClick={() => setTab('profile')}
                      >
                        Edit Profile
                      </button>
                      <button
                        type="button"
                        className={`ai-tab-btn ${tab === 'projects' ? 'active' : ''}`}
                        onClick={() => setTab('projects')}
                      >
                        Projects ({projects.length})
                      </button>
                      <button
                        type="button"
                        className={`ai-tab-btn ${tab === 'skills' ? 'active' : ''}`}
                        onClick={() => setTab('skills')}
                      >
                        Skills ({skills.length})
                      </button>
                    </>
                  )}
                </div>

                <div className="drawer-body" style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
                  {statusMsg && <div className="notice-banner success">{statusMsg}</div>}
                  {errorMsg && <div className="notice-banner error">{errorMsg}</div>}

                  {isOwner && (
                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '0.75rem',
                        padding: '0.9rem 1rem',
                        borderRadius: 'var(--radius-sm)',
                        border: '1px solid var(--border-strong)',
                        background: 'var(--bg-soft)',
                      }}
                    >
                      <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                        <strong>Owner Controls:</strong> Sync default editorial showcase ({DEFAULT_PROJECTS.length} case studies, {DEFAULT_SKILLS.length} skills, {DEFAULT_EXPERIENCE.length} roles, {DEFAULT_RESEARCH_NOTES.length} notes).
                      </div>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={busy}
                        onClick={() => void seedStarterData()}
                      >
                        {busy ? 'Publishing...' : 'Publish Starter Data'}
                      </button>
                    </div>
                  )}

                  {tab === 'workspace' && (
                    <div>
                      <h3 className="serif-title" style={{ fontSize: '1.5rem', marginBottom: '0.8rem' }}>
                        Your Saved JD Fit &amp; Scope Estimates
                      </h3>
                      {analyses.length === 0 ? (
                        <div className="notice-banner">
                          No saved analyses yet. Run the JD Fit Analyzer or Project Scope Estimator and click Save.
                        </div>
                      ) : (
                        analyses.map((a) => (
                          <div key={a.id} className="admin-table-row" style={{ alignItems: 'flex-start' }}>
                            <div style={{ flex: 1, minWidth: 220 }}>
                              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', marginBottom: '0.25rem' }}>
                                <span className="status-tag accent">{a.kind === 'jd_fit' ? 'JD Fit' : 'Scope'}</span>
                                {a.score ? <span className="status-tag positive">{a.score}% match</span> : null}
                              </div>
                              <strong>{a.title}</strong>
                              <p style={{ margin: '0.25rem 0 0', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                                {a.resultSummary}
                              </p>
                            </div>
                            <button
                              type="button"
                              className="icon-btn"
                              aria-label="Delete saved analysis"
                              onClick={() => void deleteAnalysis(a.id)}
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  )}

                  {tab === 'inquiries' && (
                    <div>
                      <h3 className="serif-title" style={{ fontSize: '1.5rem', marginBottom: '0.8rem' }}>
                        {isOwner ? 'Incoming Client & Recruiter Inquiries' : 'Your Sent Inquiries'}
                      </h3>
                      {inquiries.length === 0 ? (
                        <div className="notice-banner">No inquiries submitted yet.</div>
                      ) : (
                        inquiries.map((inq) => (
                          <div key={inq.id} className="admin-table-row" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
                            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '0.5rem' }}>
                              <div>
                                <strong>{inq.senderName}</strong>{' '}
                                <span style={{ color: 'var(--text-muted)', fontSize: '0.84rem' }}>
                                  ({inq.senderEmail}
                                  {inq.authEmail && inq.authEmail !== inq.senderEmail
                                    ? ` · verified: ${inq.authEmail}`
                                    : ''})
                                </span>
                              </div>
                              <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center' }}>
                                <span className="status-tag accent">{inq.projectType}</span>
                                <span className={`status-tag ${inq.status === 'replied' ? 'positive' : ''}`}>
                                  {inq.status}
                                </span>
                              </div>
                            </div>
                            <p style={{ margin: '0.4rem 0', fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
                              {inq.message}
                            </p>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                              <span>{inq.budgetRange || 'Budget flexible'}</span>
                              {isOwner && (
                                <div style={{ display: 'flex', gap: '0.4rem' }}>
                                  {(['new', 'reviewed', 'replied'] as const).map((st) => (
                                    <button
                                      key={st}
                                      type="button"
                                      className="btn btn-ghost btn-sm"
                                      style={{ padding: '0.25rem 0.6rem', fontSize: '0.72rem' }}
                                      onClick={() => void updateInquiryStatus(inq.id, st)}
                                    >
                                      {st}
                                    </button>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  )}

                  {isOwner && tab === 'profile' && (
                    <form className="form-stack" onSubmit={(e) => void saveProfile(e)}>
                      <div className="field-row">
                        <div className="field-group">
                          <label>Full Name</label>
                          <input
                            className="text-input"
                            required
                            maxLength={100}
                            value={editProfile.fullName}
                            onChange={(e) => setEditProfile({ ...editProfile, fullName: e.target.value })}
                          />
                        </div>
                        <div className="field-group">
                          <label>Role Title</label>
                          <input
                            className="text-input"
                            required
                            maxLength={140}
                            value={editProfile.roleTitle}
                            onChange={(e) => setEditProfile({ ...editProfile, roleTitle: e.target.value })}
                          />
                        </div>
                      </div>
                      <div className="field-group">
                        <label>Hero Tagline</label>
                        <textarea
                          className="textarea-input"
                          rows={2}
                          maxLength={320}
                          value={editProfile.tagline}
                          onChange={(e) => setEditProfile({ ...editProfile, tagline: e.target.value })}
                        />
                      </div>
                      <div className="field-group">
                        <label>Bio</label>
                        <textarea
                          className="textarea-input"
                          rows={4}
                          maxLength={2000}
                          value={editProfile.bio}
                          onChange={(e) => setEditProfile({ ...editProfile, bio: e.target.value })}
                        />
                      </div>
                      <div className="field-row">
                        <div className="field-group">
                          <label>Location</label>
                          <input
                            className="text-input"
                            maxLength={100}
                            value={editProfile.location}
                            onChange={(e) => setEditProfile({ ...editProfile, location: e.target.value })}
                          />
                        </div>
                        <div className="field-group">
                          <label>Availability</label>
                          <input
                            className="text-input"
                            maxLength={120}
                            value={editProfile.availability}
                            onChange={(e) => setEditProfile({ ...editProfile, availability: e.target.value })}
                          />
                        </div>
                      </div>
                      <button type="submit" className="btn btn-primary" disabled={busy}>
                        Save Profile Changes
                      </button>
                    </form>
                  )}

                  {isOwner && tab === 'projects' && (
                    <div className="form-stack">
                      <form
                        className="result-surface form-stack"
                        onSubmit={(e) => void createProject(e)}
                      >
                        <h4 style={{ margin: 0, fontFamily: 'var(--font-serif)', fontSize: '1.35rem' }}>
                          Add New Case Study
                        </h4>
                        <div className="field-row">
                          <input
                            className="text-input"
                            placeholder="Project Title"
                            required
                            maxLength={140}
                            value={newProjTitle}
                            onChange={(e) => setNewProjTitle(e.target.value)}
                          />
                          <select
                            className="select-input"
                            value={newProjCat}
                            onChange={(e) => setNewProjCat(e.target.value)}
                          >
                            <option>AI Agents &amp; RAG</option>
                            <option>Document AI &amp; OCR</option>
                            <option>AI Agents &amp; Automation</option>
                            <option>Full-Stack AI</option>
                          </select>
                        </div>
                        <div className="field-row">
                          <input
                            className="text-input"
                            placeholder="Impact Metric (e.g. 92% recall)"
                            required
                            maxLength={120}
                            value={newProjMetric}
                            onChange={(e) => setNewProjMetric(e.target.value)}
                          />
                          <input
                            className="text-input"
                            placeholder="Year"
                            maxLength={16}
                            value={newProjYear}
                            onChange={(e) => setNewProjYear(e.target.value)}
                          />
                        </div>
                        <textarea
                          className="textarea-input"
                          rows={2}
                          required
                          maxLength={450}
                          placeholder="Concise summary of the problem and outcome..."
                          value={newProjSummary}
                          onChange={(e) => setNewProjSummary(e.target.value)}
                        />
                        <input
                          className="text-input"
                          placeholder="Tech stack (comma separated)"
                          maxLength={300}
                          value={newProjStack}
                          onChange={(e) => setNewProjStack(e.target.value)}
                        />
                        <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>
                          <Plus size={14} /> Add Case Study
                        </button>
                      </form>

                      {projects.map((p) => (
                        <div key={p.id} className="admin-table-row">
                          <div>
                            <strong>{p.title}</strong>
                            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                              {p.category} · {p.year} · {p.impactMetric}
                            </div>
                          </div>
                          <button
                            type="button"
                            className="icon-btn"
                            aria-label={`Delete ${p.title}`}
                            onClick={() => void deleteProject(p.id)}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {isOwner && tab === 'skills' && (
                    <div className="form-stack">
                      <form
                        className="result-surface form-stack"
                        onSubmit={(e) => void createSkill(e)}
                      >
                        <h4 style={{ margin: 0, fontFamily: 'var(--font-serif)', fontSize: '1.35rem' }}>
                          Add Technical Skill
                        </h4>
                        <div className="field-row">
                          <input
                            className="text-input"
                            placeholder="Skill Name"
                            required
                            maxLength={100}
                            value={newSkillName}
                            onChange={(e) => setNewSkillName(e.target.value)}
                          />
                          <select
                            className="select-input"
                            value={newSkillCat}
                            onChange={(e) => setNewSkillCat(e.target.value)}
                          >
                            <option>Programming</option>
                            <option>Generative AI</option>
                            <option>AI &amp; ML Tools</option>
                            <option>Backend &amp; Data</option>
                            <option>Developer Tools</option>
                          </select>
                        </div>
                        <div className="field-row">
                          <input
                            className="text-input"
                            type="number"
                            min={10}
                            max={100}
                            placeholder="Proficiency %"
                            value={newSkillProf}
                            onChange={(e) => setNewSkillProf(Number(e.target.value))}
                          />
                          <input
                            className="text-input"
                            type="number"
                            min={1}
                            max={25}
                            placeholder="Years"
                            value={newSkillYears}
                            onChange={(e) => setNewSkillYears(Number(e.target.value))}
                          />
                        </div>
                        <input
                          className="text-input"
                          placeholder="Short highlight"
                          maxLength={240}
                          value={newSkillHighlight}
                          onChange={(e) => setNewSkillHighlight(e.target.value)}
                        />
                        <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>
                          <Plus size={14} /> Add Skill
                        </button>
                      </form>

                      {skills.map((s) => (
                        <div key={s.id} className="admin-table-row">
                          <div>
                            <strong>{s.name}</strong>
                            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                              {s.category} · {s.proficiency}% · {s.years} yrs
                            </div>
                          </div>
                          <button
                            type="button"
                            className="icon-btn"
                            aria-label={`Delete ${s.name}`}
                            onClick={() => void deleteSkill(s.id)}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
