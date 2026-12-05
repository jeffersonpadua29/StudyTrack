<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="src/assets/studytrack-logo-dark.png" />
    <img src="src/assets/studytrack-logo.png" alt="StudyTrack" width="320" />
  </picture>
</p>

# StudyTrack

StudyTrack is a web application that helps college and university students organize coursework, plan study time, collaborate with classmates, and manage everyday expenses. It combines a personal workspace, shared classes, and AI-assisted study tools, with English and Filipino tutoring and budgeting in Philippine pesos.

## System background

A student's day can start with an assignment in a class chat, continue with notes in a separate app, and end with a study plan written in a notebook. When deadlines, notes, and schedules are scattered, it takes extra work just to decide what to do next. StudyTrack was built around that decision. The dashboard shows what is due and what is scheduled, while the rest of the workspace lets students act on that information.

The system aims to help students prioritize coursework, make realistic study plans, find support when they get stuck, and track their expenses throughout the month.

## Problems StudyTrack addresses

| Student problem                                                     | How StudyTrack helps                                                                                                                                                                                                                |
| ------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Deadlines are scattered across classes.**                         | **My Work** brings personal tasks and shared class requirements into one list. The dashboard shows upcoming deadlines and completion progress.                                                                                      |
| **It’s hard to make time to study and stick to the plan.**          | The **Study Planner** shows sessions on a calendar, checks for overlaps, and suggests review sessions. The **Focus Timer** supports timed study and breaks.                                                                         |
| **Class materials are hard to find in a group chat.**               | **Shared Classes** group requirements, notes, and announcements. Invitation codes, join approvals, and member roles help manage class access. Students can also save personal notes and share a copy with a class.                  |
| **Students need extra practice or an explanation they can follow.** | The **Gemini Tutor** explains lessons, summarizes notes, and generates quizzes in English or Filipino. **Pip**, a customizable study pet, gives reminders, helps draft study plans, asks practice questions, and plays focus music. |
| **Students can lose track of allowance and expenses.**              | **Student Budget** records income and expenses in Philippine pesos, tracks spending by category, and shows how much remains under a monthly limit.                                                                                  |
| **Support resources can be difficult to locate.**                   | **Student Support** includes well-being check-ins and a directory of academic, scholarship, and student assistance resources.                                                                                                       |

## Tech stack

| Layer                            | Technologies                                                       | Role in StudyTrack                                                                                                                                                   |
| -------------------------------- | ------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Frontend                         | React.js, TypeScript, Vite, React Router                           | Builds the web interface, checks types, bundles the app, and handles navigation.                                                                                      |
| UI                               | Tailwind CSS, custom CSS, Lucide, Geist, Gasoek One                | Provides responsive layouts, icons, typography, and light and dark themes.                                                                                           |
| Authentication                   | Firebase Authentication                                            | Handles Google and email/password sign-in, sends email verification links, and issues ID tokens.                                                                     |
| API                              | Node.js, Express.js                                                | Runs `/api/account` for workspace, class, profile, tutor, and music requests.                                                                                         |
| Backend and database             | Supabase Edge Functions, PostgreSQL, SQL migrations, `jose`        | Verifies Firebase ID tokens, enforces workspace and class access, and stores data for signed-in users.                                                               |
| AI and music                     | Google Gemini API, YouTube Data API v3, YouTube embeds, HTML audio | Powers the tutor and Pip's conversational study help. Optional YouTube search finds tracks by title or artist, and the bundled focus track plays through HTML audio. |
| Document import                  | PDF.js and browser file APIs                                       | Extracts text from selectable PDFs and reads TXT and Markdown files in the browser.                                                                                  |
| Local and installable experience | Browser local storage, Web App Manifest, service worker            | Saves demo data locally, supports app installation, and provides an offline fallback page.                                                                           |
| Testing and tooling              | Node.js test runner, `tsx`, TypeScript compiler, Prettier          | Tests routes and core workflows, checks types, and formats source files.                                                                                             |

## How it works

1. **Sign in.** Firebase handles authentication. Email/password registration stays pending until the student opens the verification link.
2. **Open a workspace.** The browser sends a Firebase ID token to the Express API. Express forwards it to the matching Supabase Edge Function, which verifies the token before accessing personal workspace data or checking class permissions.
3. **Save and sync.** PostgreSQL stores signed-in workspace data. Revision checks and merge logic help reconcile edits from two devices. With no Firebase configuration, the demo stores its data in the browser.
4. **Request study help.** StudyTrack extracts file text locally. When a student submits study material, the tutor sends the submitted text to Gemini through a server-side function that applies a per-account request limit.

## Run locally

From the project folder on Windows, run the following commands.

```powershell
npm.cmd ci
npm.cmd run dev
```

Open the local URL printed by Vite. It serves both the React app and the Express API. The demo works without cloud credentials. To connect a cloud workspace, copy [.env.example](.env.example) to `.env.local` and fill in the Firebase and Supabase settings.

On the local Vite URL, the study companion uses the same Ollama model as Pet Pocket (`qwen3:4b-instruct`). Start Ollama on the computer running Vite and reuse the model from Pet Pocket, or install it with `ollama pull qwen3:4b-instruct`. If you already had Vite open, restart it so it picks up the local chat route. The hosted companion uses Gemini. Click the pet for care controls, click the toy ball to toss it, or choose **Ask Pip** to chat. Drag the pet or use the arrow keys while it has keyboard focus to move it. Care progress is saved in this browser for each StudyTrack account or the demo.

On Vercel, set the same variables in the project environment. The Express function uses `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` at runtime. Store private Gemini and YouTube API keys in Supabase Edge Function secrets.

Signed-in students can delete their accounts from **Settings → Delete account**. Apply the account deletion migration before deploying the updated `student-workspace`, `study-profile`, `study-classes`, `study-tutor`, and `study-music` functions. Students must archive active classes they own before deleting their account.

```powershell
npm.cmd test
npm.cmd run build
```
