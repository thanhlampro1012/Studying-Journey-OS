# StudyOS

[![CI](https://github.com/thanhlampro1012/Studying-Journey-OS/actions/workflows/ci.yml/badge.svg)](https://github.com/thanhlampro1012/Studying-Journey-OS/actions/workflows/ci.yml)

[Tiếng Việt](README.md) | **English**

A digital school notebook for university students. Open it and you see what is due today, which class is next and how many days are left before the exam. It installs like an app and keeps working offline. The interface is in Vietnamese.

**Try it:** <https://thanhlampro1012.github.io/Studying-Journey-OS/>. Press "Xem sổ mẫu" to leaf through a sample notebook, or "Mở vở mới" to start your own. No account needed.

![The desk: today's page, the exam calendar and one notebook per course](docs/screenshots/home-light.png)

| A mock exam marked in red pen | Blackboard (dark theme) |
| :---: | :---: |
| ![A graded mock exam with a score box, a teacher's note and corrections](docs/screenshots/exam-light.png) | ![Flashcard review on a green blackboard](docs/screenshots/review-dark.png) |
| **Timetable** | **The weekly "good kid" slip** |
| ![Weekly timetable, filled in by typing one sentence](docs/screenshots/timetable-light.png) | ![A slip that sums up one week of study](docs/screenshots/slip.png) |

The look comes from Vietnamese primary school: squared exercise paper, purple ink, the teacher's red pen, and the slip that pupils bring home after a good week.

## What is inside

- **Desk.** Assignments, due flashcards, today's classes and the nearest exam. Type a sentence in Vietnamese and it becomes a dated task.
- **Timetable.** Type "thứ 3, thứ 5 7h-9h30 giải tích B4-302" and the class lands in the grid. Clashes are flagged. Printable.
- **Study timer.** The wooden ruler at the bottom is the clock, and a school drum rings when time is up. It keeps running across pages and tabs. Rain, cicadas and a ceiling fan are synthesised in the browser.
- **Read and write.** Course material on one side, notes on the other. Opens PDF, Word, Excel, PowerPoint, EPUB and notebooks. Select a sentence and press `Alt N` to make a flashcard.
- **Flashcards** scheduled with SM-2.
- **Mock exams.** Write your own, import a file, or ask Claude to draft one from your slides. Wrong answers go to the mistake book.
- **Mistake book.** What went wrong, why, and the correct way. Turn open mistakes into a short quiz.
- **Statistics and report.** Exam readiness per course, a year of study, a weekly slip to share, a semester report that prints to PDF.
- **Extras:** a Codeforces problem log, a map of linked notes, an English corner, scratch paper (`Alt D`).

`Ctrl K` searches everything, with or without Vietnamese accents.

Your data stays in your browser, and one button backs the whole notebook up to a file. Signing in with Google syncs several devices (requires a Supabase project, see below).

## Running locally

Needs Node.js 22 or newer.

```bash
npm install
npm run app    # build, then open the installable version at http://localhost:4173
npm run dev    # development server at http://localhost:5173
```

No configuration is needed. To turn on sync:

1. Create a Supabase project and run the files in `database/` in order, `001` to `010`.
2. Copy `.env.example` to `.env.local` and fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.

## How it is built

React 19, TypeScript, Vite, Tailwind CSS 4, Dexie (IndexedDB), TanStack Query, Zustand, Zod. Sync uses Supabase.

- The interface only knows `IRepository`, so the local and the synced notebook share every page.
- With sync on, each change is written to a local queue first and sent later. If two devices edit the same note, both versions are kept.
- Everything read or written goes through Zod. Every Supabase table has Row Level Security. The Google Drive refresh token stays on the server, encrypted.
- SM-2, grading, readiness, graph layout and Vietnamese sentence parsing are pure functions with their own tests.

```bash
npm test           # 647 unit tests
npm run e2e        # 49 Playwright flows on the production build
npm run lint
npm run typecheck
```

The handwriting and text fonts are under the SIL Open Font License, see [`public/LICENSE-fonts.txt`](public/LICENSE-fonts.txt).
