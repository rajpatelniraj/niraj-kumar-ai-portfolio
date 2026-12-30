# Niraj Kumar — Generative AI Engineer Portfolio

Full-stack, responsive portfolio showcasing **Niraj Kumar**'s Generative AI projects, industrial automation experience at **GAIL (India) Limited**, skills, education (**B.Tech EEE, RGPV · 8.73 CGPA**), and certifications.

**Live App:** https://ai-portfolio-studio-568719496283.asia-east1.run.app

## Features

- **Warm Editorial Dual Theme** — Dark (Charcoal & Brushed Amber) and Light (Alabaster & Bronze) theme toggle, bespoke visual cards, responsive layout across mobile, tablet, and desktop.
- **Interactive AI Suite** (`src/components/AiSuite.tsx` + `server.js`)
  - **AI Portfolio Assistant** (`POST /api/ai/chat`) — Grounded Q&A over projects, GAIL experience, skills, education, and certifications.
  - **JD Fit Analyzer** (`POST /api/ai/analyze-jd`) — Weighted job description match scoring, strengths, gap notes, and recommended projects.
  - **Project Scope Estimator** (`POST /api/ai/estimate-scope`) — Generates phased architecture blueprints, milestones, and investment ranges that pre-fill the inquiry form.
  - *Note:* Runs out-of-the-box with grounded local retrieval/synthesis engines; optionally set `GEMINI_API_KEY` to enable live Gemini 2.5 Flash responses.
- **Projects Showcase** — Interactive category filtering and detail modals for **SarkariSaathi**, **BuildWise**, **LifeAdmin**, and **EduPilot**.
- **Dynamic Admin CMS Studio** (`src/components/AdminStudioDrawer.tsx`) — Google Sign-In workspace allowing the owner to update profile, projects, skills, and inquiries, and allowing visitors to track saved AI analyses and sent inquiries.
- **Audited Security Rules** — `firestore.rules` (prototype rules audited to `4/5`) enforcing public showcase reads without exposing personal email/phone PII, verified-email owner-scoped inquiries, and strictly private saved AI analyses.

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 6, Vanilla CSS Design System, Framer Motion, Lucide Icons
- **Backend:** Node.js, Express 5, Firebase Admin SDK
- **Cloud & Data:** Google Cloud Run, Firestore Enterprise, Firebase Auth (Google Sign-In)

## Local Development

```bash
# Install dependencies (including frontend dev/build deps)
bun install   # or npm install

# Build production bundle
bun run build # or npm run build

# Start Express server on http://localhost:8080
npm start
```

For Vite hot reload alongside the backend API:

```bash
# Terminal 1
npm start

# Terminal 2
bun run dev
```

## Key Files

- `server.js` — Express 5 server & AI API endpoints
- `shared/defaultPortfolio.js` — Resume-grounded seed data (profile, projects, skills, GAIL experience, education & certifications)
- `src/App.tsx` — Main portfolio UI & sections
- `src/components/AiSuite.tsx` — Interactive AI tools
- `src/components/AdminStudioDrawer.tsx` — Admin CMS & Saved Workspace drawer
- `src/styles/design-system.css` — Responsive dual-theme Vanilla CSS design system
- `firestore.rules` & `firebase-blueprint.json` — Security rules & schema documentation
