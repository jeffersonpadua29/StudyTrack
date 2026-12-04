<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="src/assets/studytrack-logo-dark.png" />
    <img src="src/assets/studytrack-logo.png" alt="StudyTrack" width="320" />
  </picture>
</p>

# StudyTrack

**StudyTrack** is a student-centered academic workspace designed to bring coursework, study planning, class collaboration, budgeting, and AI-assisted study support together in one place.

---

## Background & Purpose

Students often juggle multiple tools at once—spreadsheets for deadlines, messaging apps for group announcements, separate note apps, Pomodoro timers, and finance trackers. **StudyTrack** was built to unify those daily academic workflows into a single, distraction-free web application tailored especially for college and university students (with built-in support for Philippine pesos, local scholarship directories, and bilingual English/Filipino study help).

Whether used individually as an offline-capable local workspace or connected to the cloud for cross-device sync and shared class spaces, StudyTrack focuses on helping students stay ahead of deadlines, build consistent study habits, and collaborate cleanly with classmates.

---

## Key Capabilities

### Personal Space
- **Dashboard**: At-a-glance overview of upcoming deadlines, task completion progress, next scheduled study sessions, and class updates.
- **My Work**: Unified task manager combining personal tasks and shared class requirements, with status tracking, priorities, and detail views.
- **Study Planner**: Weekly timetable and session scheduler with overlap detection, daily study capacity limits, and smart session suggestions built around deadlines.
- **My Notes**: Private rich study notes with local highlight extraction and the option to publish a copy to a shared class.
- **Student Budget**: Monthly allowance, income, and expense tracking in Philippine pesos (`₱`) with category breakdowns and remaining-budget alerts.

### Shared Class Space
- **Collaborative Classes**: Create or join classes via invitation codes with admin approval workflows and member role management.
- **Shared Coursework & Feed**: Synced class requirements, shared notes, and class announcements across approved members.
- **Opt-in Leaderboard**: Weekly class progress ranking based on on-time first completions.

### Student Support & Study Companion (Pip)
- **AI Tutor & Quizzes**: Powered by Google Gemini to explain lessons, summarize notes, and generate 5-item practice quizzes in **English** or **Filipino** from pasted text, saved notes, or locally parsed PDF, TXT, and Markdown files.
- **Study Companion (Pip)**: A customizable study pet (owl, cat, or dog) that offers deadline reminders, conversational study help, and focus music playback (built-in ambient focus audio and optional YouTube song search).
- **Focus Timer**: Built-in Pomodoro timer with configurable study sessions and short/long breaks.
- **Resources & Well-being**: Searchable academic and scholarship resource directory alongside private well-being check-in prompts.

### Experience & Accessibility
- **Light & Dark Themes**: Supports light, dark, and system-matched themes with high-contrast neo-brutalist UI styling.
- **Offline & PWA Ready**: Installable as a Progressive Web App with an offline fallback page and automatic browser-local demo mode when cloud credentials are absent.

---

## System Architecture Overview

StudyTrack follows a decoupled client-server design:

1. **Frontend Client**: A single-page React + TypeScript application bundled with Vite. When cloud services are not configured, it runs in a browser-local demo mode; when connected, it synchronizes personal workspaces and shared class data in near real time.
2. **Authentication & Verification**: Firebase Authentication manages user sign-in (Email/Password with 6-digit email verification via Resend, plus Google Sign-In) and issues short-lived ID tokens.
3. **Serverless API & Database**: Supabase Edge Functions verify Firebase ID tokens on every request before reading or writing to Supabase Postgres. Row-Level Security (RLS) is enforced on database tables so direct client access is restricted, and personal workspaces are stored per verified user with revision-based conflict merging.
4. **AI & File Privacy**: Uploaded study files (PDF, TXT, Markdown) are parsed locally in the browser using `pdfjs-dist`—only the submitted lesson text is sent to the server-side tutor function, which enforces per-account daily request quotas before calling the Google Gemini API.

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19, TypeScript, Vite 6, React Router 7, Tailwind CSS 4, Lucide Icons, Geist & Gasoek One fonts |
| **Client Utilities** | `pdfjs-dist` (local PDF text extraction), Web Service Worker & Web App Manifest (PWA) |
| **Authentication** | Firebase Authentication (Email/Password & Google Sign-In), Resend (6-digit email verification) |
| **Backend & Database** | Supabase Postgres (with Row-Level Security & SQL migrations), Supabase Edge Functions (Deno / JavaScript), `jose` (JWT verification) |
| **AI & Media Integrations** | Google Gemini API (`study-tutor` & Pip companion), YouTube Data API v3 (`study-music`, optional) |
| **Testing & Tooling** | Node.js built-in test runner (`node --test` with `tsx`), TypeScript compiler (`tsc`), Prettier |
