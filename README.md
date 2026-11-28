# StudyTrack

A responsive academic productivity frontend built with **React, TypeScript, Vite, React Router, React Context, Axios, and Lucide**. The visual system uses locally bundled Geist fonts and plain CSS tokens.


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

The Axios client is intentionally not called in demo mode. When the backend is ready, replace the demo load/save boundary with authenticated API operations and loading/error handling. Do not send the entire browser snapshot as a trusted server update.
