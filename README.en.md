# StudyOS — Studying Journey OS

[![CI](https://github.com/thanhlampro1012/Studying-Journey-OS/actions/workflows/ci.yml/badge.svg)](https://github.com/thanhlampro1012/Studying-Journey-OS/actions/workflows/ci.yml)
![Version](https://img.shields.io/badge/version-0.17.0-3b6ea8)
![Unit tests](https://img.shields.io/badge/unit%20tests-602%20passing-2f8f5b)
![E2E](https://img.shields.io/badge/e2e-49%20flows-2f8f5b)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6)

[Tiếng Việt](README.md) · **English**

**A personal learning OS for university students.** It installs to the Windows taskbar as a PWA and keeps working offline. StudyOS puts these in one place:

- Courses, exams and dated assignments. **Hôm nay** brings upcoming deadlines, exams, chapter targets and due flashcards together.
- Read beside notes or open the file viewer with **Alt + O**. Choose **Tạo tài liệu** to write, open and download a PDF, Word (.docx) document or LaTeX (.tex) source file.
- Spaced-repetition flashcards (SM-2).
- Mock exams and a mistake vault. The editor saves drafts locally, edits saved decks and accepts alternative short answers.
- An algorithm-problem tracker that syncs with Codeforces.
- Exam-readiness scores, a weak-spot radar and a printable semester report.
- A knowledge graph.
- A sketch pad (`Alt + D`).
- A focus timer with generated background audio.
- An English corner: a vocabulary app and an IELTS practice room, with an "Ask Claude" bubble.

**Start studying.** Choose **Bắt đầu với môn của tôi** to open an empty personal workspace. Add a course, choose **Soạn đề ôn tập** on its card, and enter a short-answer or self-graded essay question. Save and practice, then review missed questions. The personal workspace and demo use separate local databases.

**Try the demo without an account:**

1. Open **https://thanhlampro1012.github.io/Studying-Journey-OS/** (or run it locally: `npm install && npm run app`).
2. Click **"Trải nghiệm Demo"** (Try the demo).
3. Follow the **30-second tour** card in the bottom-right corner. It walks through four technical highlights and detects on its own when you finish each step.

All demo data lives in your browser (IndexedDB). The interface is in Vietnamese.

![StudyOS: demo mode, the Focus Dock running across pages, Ctrl+K, the split reader, SM-2 review, analytics, the knowledge graph, a mock exam, dark and light themes](docs/media/demo.gif)

<sub>A 20-second animation recorded with Playwright against the production build: `scripts/record-demo.mjs`.</sub>

| Knowledge graph | Analytics & Readiness Score |
| :---: | :---: |
| ![Knowledge graph linking courses, notes and mistakes](docs/screenshots/graph-dark.png) | ![12-month heatmap and per-course exam readiness](docs/screenshots/analytics-light.png) |
| **Courses + Daily Pacer** | **SM-2 review (LaTeX)** |
| ![Course page with chapter progress, pacing and readiness](docs/screenshots/subjects-dark.png) | ![Flashcard rendering Bayes' theorem](docs/screenshots/review-light.png) |

---

## Features

| Area | What it does |
| :--- | :--- |
| **Courses** | Exam countdown, a **Daily Pacer** that spreads the remaining chapters over the days left, XP, study streaks, an exam-readiness score |
| **Split Reader** | PDFs stored inside the app (offline), Markdown/LaTeX/code notes with `[[wiki]]` links; `Alt+N` turns a PDF selection into a flashcard that remembers its page |
| **Review** | Hand-written **SM-2**; `Space` and `1`–`4` shortcuts; cards you forget come back at the end of the session |
| **Mock exams** | Four question types, a full-screen **Boss Fight** mode that counts tab switches, post-exam analysis (slow-and-wrong, rushed-and-wrong…), JSON import/export |
| **Mistake vault** | Root-cause tagging, weak-spot statistics, turn a mistake into a flashcard or a 15-minute "mistake-killer" quiz |
| **Algorithms** | **Codeforces** sync (throttled and cached), snippet vault, rating chart, SM-2 rescheduling of problems worth re-solving |
| **English** | Embeds the **LinhLamEnglish** vocabulary app and an **IELTS practice room**; reads vocabulary progress (same origin, read-only) into a sidebar badge and a 14-day chart; an **Ask Claude** bubble drafts the question and opens claude.ai |
| **Analytics** | 12-month heatmap, per-course **Readiness Score**, weekly summary, due-card forecast, weakest chapters, a **weak-spot radar** (SVG), a shareable **weekly wrap-up PNG** |
| **Semester report** | `/report` for the semester, the last 90 days or all time; **PDF export** through the browser's print dialog (A4 print CSS, always white even in dark mode) |
| **Knowledge graph** | Courses, notes and mistakes as one network; shows cross-course links, orphan notes and topics not yet written |
| **Focus Dock** | Pomodoro/Flowtime that **never stops** when you change pages; binaural and noise audio synthesised with Web Audio |
| **Sketch pad `Alt + D`** | Quick canvas for graphs, trees and diagrams: pen, line, arrow, node, eraser; undo/redo; copy or download as PNG; autosaves |
| **`Ctrl + K`** | Accent-insensitive command palette with acronyms (`mmt` → *Mạng máy tính*) and **full-text search** over notes, mistakes and flashcards: on IndexedDB in demo mode, on PostgreSQL in cloud mode |
| **Data** | Personal and demo workspaces (separate IndexedDB databases) or cloud mode (Supabase) with an **offline sync queue**; JSON backup/restore; light and dark themes; **opt-in Sentry** error tracking (off by default) |
| **Recruiter demo** | A **30-second tour** that detects each completed step (no "Next" button), with a "do it for me" button |

---

## Architecture

```mermaid
flowchart LR
  UI["React 19 UI<br/>(features/*)"] -->|TanStack Query| REPO{{"IRepository"}}
  REPO --> GUEST["LocalGuestRepository<br/>Dexie · IndexedDB"]
  REPO --> OFFLINE["OfflineRepository<br/>outbox · sync engine"]
  OFFLINE --> CLOUD["SupabaseRepository<br/>PostgreSQL + RLS + FTS"]
  CLOUD --> EDGE["Edge Functions<br/>codeforces-sync · google-drive · exam-generator"]
  DOCK <-.->|private Broadcast channel| RT["Supabase Realtime"]
  UI -.->|postMessage| WORKERS["Web Workers<br/>pdf.js · deck parser · graph layout"]
  UI --- DOCK["Focus Dock<br/>Zustand + Web Audio (outside the router)"]
```

- **Repository pattern with two modes.**
  - The UI only knows the `IRepository` interface. Guest mode runs entirely on IndexedDB; cloud mode runs on PostgreSQL (Supabase) with **row-level security** on every table.
  - Everything that crosses a boundary (database rows, JSON, localStorage, API responses, user files) is **validated with Zod**.
- **Offline-first cloud mode.** Writes go to a per-user outbox in IndexedDB first; a sync engine replays them in order when the network is back. The UI reads its own pending writes, so nothing "disappears" while offline.
- **The main thread never blocks.** PDF parsing, deck parsing and graph layout run in **Web Workers**.
- **An unstoppable Focus Dock.** Its state lives outside the component tree (a Zustand module and a singleton `AudioContext`), so navigation never interrupts the audio or the timer.
- **Pure logic, separate from the UI.** SM-2, exam grading, the Readiness Score, Codeforces normalisation, search, graph building and force layout are pure functions with unit tests.

## Engineering highlights

- **Offline sync engine (written from scratch).**
  - The outbox **coalesces** edits to the same record (insert + update → one insert; insert + delete → nothing).
  - Retries use exponential backoff (2 s → 60 s, 20% jitter). Network errors, 408, 429 and 5xx are retried; other 4xx errors go to a dead-letter state the user can retry or discard.
  - Writes are **idempotent** (client-generated UUIDs + upsert), so a retry after a lost response never duplicates data.
  - **Conflict detection for notes**: an update only applies if the server row still has the `updated_at` the client last saw. Otherwise the local version is kept as a "(Conflict Copy)" note, so neither side's text is lost.
- **Vietnamese full-text search in PostgreSQL** (`database/004`).
  - Generated `tsvector` columns with GIN indexes on notes, mistakes and flashcards. Text goes through `unaccent` first, so `dinh tuyen` matches *Định tuyến*. Uses the `simple` configuration, because Vietnamese is an isolating language and has no inflection to stem.
  - Prefix queries (`'dinh':* & 'tuy':*`) match while you type. `pg_trgm` `word_similarity` catches small typos in titles.
  - The query parser keeps only letters and digits, so user input can never inject `tsquery` syntax.
  - The RPC runs as `SECURITY INVOKER`, so RLS still applies. It was tested against a real Postgres engine (PGlite) with two users to confirm that one user never sees the other's rows.
  - Offline, or before the migration has been run, `Ctrl+K` falls back to the same ranking rules on local data.
- **Multi-device realtime Pomodoro.** Start the timer on a laptop and the phone shows the same running clock. Supabase Broadcast on a **private** channel (RLS on `realtime.messages`); simultaneous presses are resolved with a Lamport-style `rev` counter, clock skew between devices is compensated, and only the device that started the session logs it, so nothing is duplicated.
- **Google Drive with delta sync.** OAuth authorization code flow through an Edge Function: the **refresh token stays on the server**, encrypted with **AES-256-GCM** (WebCrypto), and never reaches the browser, which keeps only the short-lived access token in memory. Later syncs ask `changes.list` from a `startPageToken` fetched *before* the full listing, so no file is missed.
- **Hand-written SM-2.** Ease factor floored at 1.3, intervals 1 → 6 → I·EF, capped at 10 years. A review session is a pure reducer.
- **Readiness Score** = 0.35 · chapter coverage + 0.40 · mock-exam score **weighted with a 10-day half-life** + 0.25 · SM-2 card stability. The overall score appears once all three components have data. Individual measurements remain available while evidence is incomplete.
- **Knowledge graph.** A **hand-written Fruchterman–Reingold** force layout (no library) with a fixed seed, so the same data always gives the same picture. It runs in a Web Worker and is drawn as SVG with pan and zoom around the cursor and full keyboard control.
- **Exam engine.** Questions are a Zod *discriminated union*. Every attempt stores an **immutable snapshot** of the exam, so later edits never rewrite history.
- **Rate-limit-safe Codeforces sync.** A 30-minute client throttle plus a server-side cache (Edge Function). Upserts on a UNIQUE key **never downgrade a status or overwrite a user's snippet**. The function uses the user's JWT, so RLS applies and no `service_role` key is needed.
- **Tested IndexedDB migrations.** Dexie v1 → v8, plus *seed additions*: a device on an older version only **gains** new demo data and never loses what the user entered.
- **Weekly wrap-up image drawn with Canvas 2D**, not a DOM screenshot: no extra library, a fixed 1200×675 image at 2× density. The numbers behind it (best 2-hour window via a sliding window, text fitting via binary search) are pure, tested functions.
- **Vector sketch pad.** Strokes, not pixels: per-stroke undo and erase, a few KB in localStorage validated with Zod. Colours are stored by *role*, so strokes recolour when the theme changes.
- **Page-level error boundary.** A crashing page only replaces the content area. The sidebar and the Focus Dock keep running.
- **Privacy-respecting opt-in Sentry.** Without `VITE_SENTRY_DSN` the SDK is not in the bundle at all. With it, the SDK loads lazily and strips email, IP and query strings before sending.
- **Safe backups.** Backup files are validated with the app's own schemas and restored in **one transaction**, so a failure halfway rolls everything back.
- **Security.**
  - RLS on every table; the client only ever holds the anon key.
  - Triggers use `SECURITY DEFINER` with `search_path = ''`.
  - The Google Drive refresh token lives only on the server, encrypted with AES-256-GCM. The token table has no client policy at all; only the Edge Function can touch it.
- **Accessibility measured by a script** (Playwright, 10 pages × 2 themes × 2 viewports): WCAG AA 4.5:1 contrast, ≥ 44px touch targets on coarse pointers, a skip link, and a mobile menu that returns focus correctly.

## Quality

- TypeScript `strict` + `noUncheckedIndexedAccess`, no `any`.
- **Oxlint** (hooks rules, `no-explicit-any`, regex, Vitest…): 0 errors, 0 warnings.
- **602 unit tests** (Vitest, 68 files) for the pure logic, including the sync engine, search, realtime sync, token encryption, Drive delta sync and AI exam parsing.
- **49 Playwright E2E flows** against the production build:
  - entering the demo and finishing the tour; every page opens with no console errors and **no outgoing requests**;
  - offline personal workspace, SM-2 review, adding a course, Today tasks, per-subject mistake review, editing a `[[wiki]]` note, viewing/creating PDF·Word·LaTeX·EPUB·ODS·ZIP;
  - JSON backup → restore; composing/editing exams, AI exam generation, submitting an exam (including mocked Cloud offline exam) → wrong answers land in the mistake vault;
  - multi-tab Focus Dock & mocked Realtime Pomodoro (single Micro-Log persistence, survives navigation/Error Boundary/YouTube);
  - mocked Codeforces sync & Drive folder browsing, 375px mobile navigation (`Esc`, skip link), and the English page.
- **GitHub Actions:** `verify` (lint → typecheck → unit tests → build) and `e2e` run in parallel; `deploy` publishes to GitHub Pages only when both pass.

## Performance

Measured on the development machine (Windows, Edge, no network or CPU throttling), production build. Reproduce with `npm run bench` and `npm run bench:demo`.

| Metric | Result |
| :--- | ---: |
| Welcome screen first contentful paint | ~488 ms |
| "Try the demo" click → demo data on screen (including IndexedDB writes) | ~246 ms |
| Initial JS (gzip) | ~215 kB |
| Graph layout, 150 nodes / 298 edges, 300 iterations (Web Worker) | ~22 ms |
| Graph layout, 300 nodes / 598 edges, 300 iterations | ~74 ms |
| Accent-insensitive `Ctrl+K` over 2,000 items | ~5.5 ms |
| SM-2: grading 10,000 cards | ~14 ms |

What keeps initial load small:
- `pdf.js`, KaTeX and `shiki` load only on demand via lazy routes; Shiki also lazy-loads each language grammar per code block;
- `supabase-js` and the sync chunk load only when Cloud Mode is configured;
- Sentry is excluded completely from the build when `VITE_SENTRY_DSN` is unset.

## Tech stack

React 19 · Vite 8 · TypeScript 7 · Tailwind CSS 4 · TanStack Query 5 · Zustand 5 · Zod 4 · Dexie 4 (IndexedDB) · React Router 8 · Supabase (PostgreSQL, Auth, Edge Functions) · pdf.js · shiki · KaTeX · vite-plugin-pwa · Vitest · Playwright · Oxlint · Sentry (optional)

## Running locally

Requires Node.js 22+.

```bash
npm install
npm run app         # build + serve the installable PWA at http://localhost:4173
npm run dev         # development server (http://localhost:5173)
npm test            # unit tests
npm run e2e         # build + Playwright E2E
npm run typecheck
npm run lint        # Oxlint
npm run bench       # core-logic benchmarks
```

The demo needs no configuration. To enable **cloud mode**:

1. Create a Supabase project.
2. Run `database/001` → `009` in order.
3. Create `.env.local` from `.env.example` with only `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.

## Roadmap

| Stage | Status |
| :--- | :--- |
| 0–3 · Foundation, Focus Dock, Split Reader, SM-2, mock exams, mistake vault, algorithms | Done; SQL `001`–`009` + RLS (15/15 tables) and `codeforces-sync` / `exam-generator` Edge Functions deployed on Supabase |
| 4 · Offline sync queue, Vietnamese full-text search, Drive delta sync, Realtime | Done; `google-drive` Edge Function and Google OAuth enabled — awaiting two-device & live Drive/Codeforces verification |
| 5 · Analytics, knowledge graph, recruiter tour, weekly wrap-up, weak-spot radar, semester report, sketch pad, error boundary + Sentry, Oxlint, E2E + CI, benchmarks | Done (+ CI/GitHub Pages live); Sentry and `ANTHROPIC_API_KEY` are optional |
