# StudyTrack

A responsive academic productivity frontend built with **React, TypeScript, Vite, React Router, React Context, Axios, and Lucide**. The visual system uses locally bundled Geist fonts and plain CSS tokens.

## Run locally

```powershell
npm.cmd install
npm.cmd run dev
```

Open the local URL printed by Vite (normally http://127.0.0.1:5173). On Windows, `npm.cmd` avoids PowerShell's restriction on `npm.ps1`. On other platforms, use `npm`.

```powershell
npm.cmd run build
npm.cmd run preview
npm.cmd test
```

`build` checks TypeScript and creates a production bundle in `dist/`. `test` checks shared-task insertion/editing, completion dates, planner insertion/editing, overlapping sessions, and browser-storage failures. Deployments using history routing must serve `index.html` for unknown application paths.

## Frontend demo scope

The app opens directly into a sample student workspace. It is **not connected to a backend**. All sample data and changes are saved under `studytrack.demo.v1` in this browser's local storage. Use Settings → Reset demo data to restore the samples.

- Authentication pages demonstrate sign-in, registration, recovery, and profile setup. They do not authenticate users, store passwords, or send emails. Any valid demo email and a nonempty demo password can enter the sign-in flow.
- Task completion, subtasks, forms, filtering, sorting, class creation/joining, notes, announcements, member controls, notifications, profile changes, and study sessions work locally.
- Use invitation code **STUDY101** to join an additional sample class. Existing class codes open classes already joined. Arbitrary invitation codes cannot be resolved without a backend.
- Web Development demonstrates **Owner** controls, HCI demonstrates **Moderator**, and Database Systems / Algorithms demonstrate **Member**.
- Role restrictions are interface behavior, not security enforcement. Real permissions must be checked in Express.
- Classmate progress, enrollment totals, and other students' leaderboard scores are labeled sample data. Your task counts, chart, study workload, and points are computed from local tasks.
- Notification delivery preferences are stored for future integration; email and push notifications are not sent. Progress visibility and leaderboard participation affect the demo UI immediately.
- Data is local to one browser. This version does not synchronize across accounts or devices.

## Project structure

```text
src/
  App.tsx                  Route definitions
  components/              Layout, accessible dialog, shared UI, task editor
  pages/                   Dashboard, tasks, classes, notes, planner, account
  state/AppContext.tsx     Shared React state and completion actions
  data/seed.ts             Clearly identified sample data
  services/
    demoRepository.ts      Active localStorage persistence
    api.ts                 Axios client for future Express integration
  lib/
    dates.ts               Local calendar dates and due states
    operations.ts          Task/session updates and overlap validation
  types.ts                 Frontend data contracts
  tokens.css               Reusable visual tokens
  styles.css               Responsive styles and reduced-motion support
tests/                     Workflow regression tests
design-system/             Approved design decisions
```

## Architecture based on your reference

The frontend follows the separation in the React → shared context → Axios → Express → MySQL reference. Shopping-specific modules are replaced by academic modules.

```text
Student interaction
  → React page / reusable component
  → AppContext + validated domain operation
  → demoRepository → browser storage             [active now]

Future integration:
  → Axios services/api.ts
  → Express authenticated routes + authorization
  → service / controller
  → mysql2 connection pool + parameterized SQL
  → MySQL
  → JSON response → React state → updated view
```

The Axios client is intentionally not called in demo mode. When the backend is ready, replace the demo load/save boundary with authenticated API operations and loading/error handling. Do not send the entire browser snapshot as a trusted server update.

Suggested Express routes:

| Feature                   | Proposed API                                                                            |
| ------------------------- | --------------------------------------------------------------------------------------- |
| Authentication            | `/api/auth/register`, `/api/auth/login`, `/api/auth/logout`, `/api/auth/password-reset` |
| Profile                   | `/api/user/profile`                                                                     |
| Personal tasks            | `/api/tasks`, `/api/tasks/:id`                                                          |
| Classes and invitations   | `/api/classes`, `/api/classes/join`, `/api/classes/:id`                                 |
| Shared requirements       | `/api/classes/:id/tasks`                                                                |
| Individual progress       | `/api/tasks/:id/progress`, `/api/tasks/:id/subtasks`                                    |
| Collaboration             | `/api/classes/:id/notes`, `/announcements`, `/members`, `/progress`                     |
| Planner                   | `/api/study-sessions`                                                                   |
| Notifications/preferences | `/api/notifications`, `/api/user/preferences`                                           |
| Gamification              | `/api/leaderboard`                                                                      |

Suggested MySQL entities: `users`, `classes`, `class_members`, `tasks`, `task_progress`, `subtasks`, `notes`, `announcements`, `study_sessions`, `notifications`, and `user_preferences`. Keep shared task metadata separate from per-user completion records. Check class membership and roles on the server, validate every mutation, and derive points from trusted completion records.

## Verification

- TypeScript and production build checked.
- Automated workflow tests run with Node's test runner and `tsx`.
- Browser visual review was unavailable: computer automation could not establish Chrome's current URL and stopped. Responsive CSS is implemented but mobile/desktop appearance and keyboard behavior still need a manual browser pass.

Suggested manual checks: create a task and complete it; add a shared requirement as owner; open Database Systems as member; create/edit a note; schedule a session and attempt an overlap; mark a notification read; reload to check persistence; inspect widths of 375, 768, 1024, and 1440px; Tab through a modal and close it with Escape.
