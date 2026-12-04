# StudyTrack

StudyTrack is a React and Vite student workspace. The frontend uses TypeScript and Tailwind CSS. The hosted tutor function uses JavaScript.
Use Node 22.13+ or 24+. Install the project dependencies with `npm.cmd ci`.

Without Firebase configuration, the app opens a browser-local demo. Choose **Student support** from the overview or sidebar to try a bilingual example quiz, build a plan, browse resources, or customize your companion.

## 1. Set up the Firebase login

1. In the [Firebase Console](https://console.firebase.google.com/), create or select a project. Open **Project settings → General → Your apps** and register a **Web** app.
2. Open **Authentication → Sign-in method**. Enable **Email/Password** and **Google**. Select a project support email when enabling Google. [Firebase email/password setup](https://firebase.google.com/docs/auth/web/password-auth) and [Google sign-in setup](https://firebase.google.com/docs/auth/web/google-signin).
3. Open **Authentication → Settings → Authorized domains**. Add `localhost` for testing and your production hostname when you deploy. Use `http://localhost:5173` locally with the command below.
4. Create `.env.local` by copying [.env.example](.env.example). In that file, fill in these values from the Firebase web app configuration:

   ```powershell
   Copy-Item .env.example .env.local
   ```

   ```dotenv
   VITE_FIREBASE_API_KEY=your-firebase-api-key
   VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
   VITE_FIREBASE_PROJECT_ID=your-firebase-project-id
   VITE_FIREBASE_APP_ID=your-firebase-web-app-id
   ```

5. Run `npm.cmd run dev -- --host localhost` and open the localhost URL Vite prints. Try **Create an account** or **Continue with Google**. Firebase lists successful sign-ins under **Authentication → Users**. With only Firebase configured, StudyTrack confirms sign-in and shows that the workspace database needs setup.

## 2. Establish the Supabase Postgres database

1. Create or select a project in the [Supabase Dashboard](https://supabase.com/dashboard). Install the [Supabase CLI](https://supabase.com/docs/guides/local-development/cli/getting-started) and run these commands from the StudyTrack folder. The project ref is the identifier in your Supabase dashboard URL.

   ```powershell
   supabase login
   supabase link --project-ref YOUR_SUPABASE_PROJECT_REF
   supabase db push
   ```

2. Copy the Supabase project URL and **publishable key** from the project's **Connect** dialog into the same `.env.local` file.

   ```dotenv
   VITE_SUPABASE_URL=https://YOUR_SUPABASE_PROJECT_REF.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=your-supabase-publishable-key
   ```

3. Set the Firebase project ID as a Supabase Edge Function secret. Match it exactly to `VITE_FIREBASE_PROJECT_ID`. Deploy the workspace function, which verifies Firebase tokens on the server before accessing Postgres.

   ```powershell
   supabase secrets set FIREBASE_PROJECT_ID=YOUR_FIREBASE_PROJECT_ID
   supabase functions deploy student-workspace
   ```

4. Restart Vite, sign in, and create a task. Edit it, reload, and confirm the edit persists, then delete it and reload again. Sign in from another browser with the same account to verify sync. A second account should have its own workspace. The initial Firebase sign-in creates a row in `firebase_student_workspaces` when the app connects to Supabase. Browser demo data and any older Supabase Auth workspaces require a separate migration if you want to move them.

## 3. Enable shared classes

After applying the shared classes migration, deploy the class service with `supabase functions deploy study-classes`. The Firebase project setting used by the workspace function also applies here.

In **My classes**, create a class with a name and optional description. The creator is the admin and can copy the generated invitation code. A second student can choose **Join class**, enter that code, and wait for approval. The admin reviews requests in **Members**. Approved students can refresh **My classes** to see the class. The opt-in **Leaderboard** tab ranks on-time first completions for the current week within that class.

Classes previously created as private workspace records remain available in **Private workspace classes**. New shared classes use the approval flow.

After applying the workspace expansion migration, approved members can post notes under **Shared notes** and admins can publish **Announcements**. **Class settings → Delete class** hides the class and disables its invitation code. The admin can restore it from **My classes → Deleted classes**.

**Personal Space → My Work** includes approved class assignments. **My Notes** stays private and can publish a copy to a class. Visible class screens and work lists check for changes every six seconds. An idle personal workspace checks every ten seconds. Updates also resume when the tab becomes visible or the connection returns.

### Enable six-digit signup verification

1. Verify a sending domain in [Resend](https://resend.com/docs/dashboard/domains/introduction) and create a sending API key.
2. In the same Google Cloud project as Firebase Auth, create a service account with permission to generate Firebase Auth verification actions (`firebaseauth.users.sendEmail`) and create its JSON key.
3. In **Supabase → Edge Functions → Secrets**, set `RESEND_API_KEY`, `VERIFICATION_EMAIL_FROM` (an address on the verified domain), `FIREBASE_VERIFICATION_SERVICE_ACCOUNT` (the service account JSON), and `EMAIL_VERIFICATION_SECRET` (a random 32-byte secret). Set `FIREBASE_PROJECT_ID` as above. Keep these values out of the frontend and repository. Generate a random secret locally with `node -p "require('node:crypto').randomBytes(32).toString('hex')"`.
4. Apply the linked database migrations with `npx.cmd supabase db push` and deploy with `npx.cmd supabase functions deploy verify-email` before publishing the updated frontend. Test with a new email/password account.

Signups receive a six-digit code that expires in 10 minutes. Codes can be requested once per minute, up to five per email per 24-hour window, with five attempts per code. Google sign-in and Firebase password-reset emails are unchanged.

## 4. Enable the AI tutor

Create a [Gemini API key in Google AI Studio](https://aistudio.google.com/apikey) and save it as `GEMINI_API_KEY` under **Supabase → Edge Functions → Secrets**. The tutor defaults to `gemini-3.1-flash-lite`. Optionally set `GEMINI_MODEL` to another Gemini model that supports structured output. Run `supabase functions deploy study-tutor`, then try an explanation or quiz from **Student support**. Keep the Gemini API key and Supabase service-role key on the server. Google Gemini processes the lesson text submitted to the tutor.

For static hosting, build with the public Vite environment variables set, serve `dist/` over HTTPS, and rewrite unknown application paths to `index.html`.

## Data and feature behavior

- Deploy `study-profile` after the profile storage migration to enable 5 MB JPG, PNG, or WebP avatars and school/course suggestions. Avatar links can be viewed by anyone who has the URL. Typed school and course names save to the student's profile and enter the suggestion catalog as unapproved entries. The starting Philippine school catalog is a sample of institutions from the [CHED directory](https://heida.ched.gov.ph/hei-directory).

- Firebase handles sign-in. Supabase Edge Functions verify Firebase ID tokens and use the verified project and user IDs to scope database operations. Postgres row-level security is enabled and direct browser roles have no access to workspace or class tables. Personal tasks, notes, and study sessions persist in a versioned document per account. New shared classes, memberships, join requests, requirements, and per-student progress use their own Postgres tables.
- The tutor explains lessons, summarizes notes, and generates practice quizzes in English or Filipino. It accepts pasted text, saved notes, and text extracted from PDF, TXT, or Markdown. Files are read locally. Only the text the student submits is sent to the tutor. PDFs must contain selectable text. Limits are 10 MB, 60 PDF pages, 30,000 characters per request, and 15 AI requests per account per UTC day.
- Suggested study sessions fit around existing sessions, account study limits, preferred start time, and deadlines. Students can preview and save sessions to the existing planner, where they can edit or delete them.
- Quiz progress reports scores by topic and marks topics below 70% after two attempts. Resource links lead to official providers, and students can search by category or keyword. Well-being check-ins suggest support options without saving responses. Companion name and character preferences are saved.

## Account passwords and Pip music search

Set the Firebase Authentication password policy to **Require**, with a minimum of 12 characters and uppercase, lowercase, numeric, and non-alphanumeric requirements. Firebase then enforces the same rules for password resets and API clients.

Pip uses the same Gemini configuration and daily request limit as the tutor. Pip can make study plans, ask one practice question at a time, and explain topics. Gemini receives the current message and up to three recent AI exchanges in the open workspace. Open Pip to play the built-in focus track, or type “play music.” For in-app song results, enable YouTube Data API v3 and set its server key as `YOUTUBE_API_KEY` in Supabase Edge Function secrets, then deploy `study-music`. Pip can open YouTube search and play supported YouTube links before that service is configured.
