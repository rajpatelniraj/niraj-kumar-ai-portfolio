export interface PortfolioProfile {
  id: string;
  ownerId?: string;
  isPublic: boolean;
  fullName: string;
  roleTitle: string;
  tagline: string;
  bio: string;
  location: string;
  availability: string;
  yearsExperience: number;
  modelsDeployed: number;
  researchNotesCount: number;
  portraitUrl: string;
  githubUrl: string;
  linkedinUrl: string;
  updatedAt: string;
}

export interface ProjectItem {
  id: string;
  ownerId?: string;
  isPublic: boolean;
  title: string;
  slug: string;
  category: string;
  year: string;
  summary: string;
  challenge?: string;
  solution?: string;
  impactMetric: string;
  secondaryMetric?: string;
  architecture?: string;
  imageUrl?: string;
  techStack: string[];
  repoUrl?: string;
  liveUrl?: string;
  featured: boolean;
  order: number;
  updatedAt: string;
}

export interface SkillItem {
  id: string;
  ownerId?: string;
  isPublic: boolean;
  name: string;
  category: string;
  proficiency: number;
  years: number;
  highlight?: string;
  order: number;
  updatedAt: string;
}

export interface ExperienceItem {
  id: string;
  ownerId?: string;
  isPublic: boolean;
  role: string;
  organization: string;
  period: string;
  location?: string;
  summary: string;
  achievements: string[];
  order: number;
  updatedAt: string;
}

export interface ResearchNoteItem {
  id: string;
  ownerId?: string;
  isPublic: boolean;
  title: string;
  topic: string;
  readTime: string;
  publishedDate: string;
  excerpt: string;
  content: string;
  updatedAt: string;
}

export interface InquiryItem {
  id: string;
  ownerId: string;
  authEmail: string;
  senderName: string;
  senderEmail: string;
  company?: string;
  projectType: string;
  budgetRange?: string;
  message: string;
  status: 'new' | 'reviewed' | 'replied';
  createdAt: unknown;
}

export interface AiAnalysisItem {
  id: string;
  ownerId: string;
  kind: 'jd_fit' | 'scope_estimate';
  title: string;
  score?: number;
  inputSummary: string;
  resultSummary: string;
  tagsText?: string;
  createdAt: unknown;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  citations?: { title: string; type: string; highlight: string }[];
  suggestions?: string[];
  engine?: string;
  timestamp: string;
}

export interface JdAnalysisResult {
  overallScore: number;
  verdict: string;
  roleSummary: string;
  matchedSkills: { name: string; evidence: string; category: string }[];
  gapAreas: { name: string; mitigation: string }[];
  recommendedProjects: { title: string; impactMetric: string; reason: string }[];
  pitchSummary: string;
  engine: string;
}

export interface ScopeEstimateResult {
  projectTitle: string;
  estimatedTimeline: string;
  investmentRange: string;
  complexity: 'Focused Sprint' | 'Production System' | 'Enterprise Platform';
  architectureLayers: { stage: string; detail: string }[];
  milestones: { phase: string; duration: string; deliverables: string }[];
  riskMitigations: string[];
  recommendedStack: string[];
  executiveSummary: string;
  engine: string;
}
