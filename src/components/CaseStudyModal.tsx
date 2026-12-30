import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUpRight, BookOpen, Layers, X } from 'lucide-react';
import { useEffect } from 'react';
import type { ProjectItem, ResearchNoteItem } from '../types/portfolio';
import { RichText } from './RichText';

interface ProjectModalProps {
  project: ProjectItem | null;
  onClose: () => void;
  onAskAboutProject: (title: string) => void;
}

export function ProjectModal({ project, onClose, onAskAboutProject }: ProjectModalProps) {
  useEffect(() => {
    if (!project) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [project, onClose]);

  return (
    <AnimatePresence>
      {project && (
        <motion.div
          className="modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            className="modal-panel"
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.98 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label={project.title}
          >
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <span className="status-tag accent">{project.category}</span>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                  {project.year}
                </span>
              </div>
              <button type="button" className="icon-btn" onClick={onClose} aria-label="Close case study">
                <X size={18} />
              </button>
            </div>

            {project.imageUrl && (
              <div style={{ aspectRatio: '16/8', overflow: 'hidden', borderBottom: '1px solid var(--border)' }}>
                <img
                  src={project.imageUrl}
                  alt={project.title}
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
              </div>
            )}

            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '1.35rem' }}>
              <div>
                <h2 className="serif-title" style={{ fontSize: 'clamp(1.9rem, 3.6vw, 2.75rem)', marginBottom: '0.65rem' }}>
                  {project.title}
                </h2>
                <p className="lead-copy" style={{ maxWidth: 'none' }}>
                  {project.summary}
                </p>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                  gap: '0.9rem',
                  padding: '1rem',
                  borderRadius: 'var(--radius-md)',
                  background: 'var(--bg-soft)',
                  border: '1px solid var(--border)',
                }}
              >
                <div>
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.69rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                    Primary Outcome
                  </span>
                  <div style={{ fontSize: '1.05rem', fontWeight: 600, color: 'var(--accent)', marginTop: '0.2rem' }}>
                    {project.impactMetric}
                  </div>
                </div>
                {project.secondaryMetric && (
                  <div>
                    <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.69rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                      Operational Result
                    </span>
                    <div style={{ fontSize: '1.05rem', fontWeight: 600, marginTop: '0.2rem' }}>
                      {project.secondaryMetric}
                    </div>
                  </div>
                )}
              </div>

              {(project.challenge || project.solution) && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1.25rem' }}>
                  {project.challenge && (
                    <div>
                      <h4 style={{ fontFamily: 'var(--font-mono)', fontSize: '0.73rem', letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--text-muted)', margin: '0 0 0.45rem' }}>
                        Problem Statement
                      </h4>
                      <p style={{ margin: 0, fontSize: '0.93rem', color: 'var(--text-secondary)' }}>{project.challenge}</p>
                    </div>
                  )}
                  {project.solution && (
                    <div>
                      <h4 style={{ fontFamily: 'var(--font-mono)', fontSize: '0.73rem', letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--text-muted)', margin: '0 0 0.45rem' }}>
                        Engineering Approach
                      </h4>
                      <p style={{ margin: 0, fontSize: '0.93rem', color: 'var(--text-secondary)' }}>{project.solution}</p>
                    </div>
                  )}
                </div>
              )}

              {project.architecture && (
                <div
                  style={{
                    padding: '1rem 1.15rem',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border)',
                    background: 'var(--bg)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontFamily: 'var(--font-mono)', fontSize: '0.72rem', color: 'var(--accent)', marginBottom: '0.45rem' }}>
                    <Layers size={14} /> SYSTEM PIPELINE
                  </div>
                  <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.82rem', color: 'var(--text)', lineHeight: 1.6 }}>
                    {project.architecture}
                  </div>
                </div>
              )}

              <div className="tech-list">
                {project.techStack.map((tech) => (
                  <span key={tech} className="tech-chip">
                    {tech}
                  </span>
                ))}
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.7rem', paddingTop: '0.5rem', borderTop: '1px solid var(--border)' }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    onClose();
                    onAskAboutProject(project.title);
                  }}
                >
                  Ask AI Assistant About This
                </button>
                {project.liveUrl && (
                  <a href={project.liveUrl} target="_blank" rel="noreferrer" className="btn btn-secondary">
                    Case Reference <ArrowUpRight size={15} />
                  </a>
                )}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

interface NoteModalProps {
  note: ResearchNoteItem | null;
  onClose: () => void;
}

export function ResearchNoteModal({ note, onClose }: NoteModalProps) {
  useEffect(() => {
    if (!note) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [note, onClose]);

  return (
    <AnimatePresence>
      {note && (
        <motion.div
          className="modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            className="modal-panel"
            style={{ maxWidth: 680 }}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label={note.title}
          >
            <div className="modal-header">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', fontFamily: 'var(--font-mono)', fontSize: '0.73rem', color: 'var(--accent)' }}>
                <BookOpen size={14} /> {note.topic} · {note.readTime}
              </span>
              <button type="button" className="icon-btn" onClick={onClose} aria-label="Close note">
                <X size={18} />
              </button>
            </div>
            <div className="modal-body">
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.74rem', color: 'var(--text-muted)', marginBottom: '0.5rem' }}>
                Published {note.publishedDate}
              </div>
              <h2 className="serif-title" style={{ fontSize: 'clamp(1.75rem, 3.2vw, 2.4rem)', marginBottom: '1.15rem' }}>
                {note.title}
              </h2>
              <div style={{ fontSize: '0.98rem', color: 'var(--text-secondary)', lineHeight: 1.75 }}>
                <RichText text={note.content} />
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
