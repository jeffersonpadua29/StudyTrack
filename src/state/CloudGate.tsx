import PasswordStrength from "../components/PasswordStrength";
import { acceptsPassword } from "../lib/password";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  checkActionCode,
  applyActionCode,
  ActionCodeOperation,
  reload,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  type User,
} from "@firebase/auth";
import AuthPreview from "../components/AuthPreview";
import BrandLogo from "../components/BrandLogo";
import { Field } from "../components/ui";
import { AppProvider } from "./AppContext";
import { cloud, loadWorkspace, saveWorkspace } from "../services/cloud";
import {
  firebaseAuth,
  signOutAccount,
  hasPassword,
} from "../services/firebase";

export default function CloudGate({ children }: { children: ReactNode }) {
  if (!firebaseAuth) return <AppProvider>{children}</AppProvider>;
  return <AccountGate>{children}</AccountGate>;
}

function AccountGate({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null | undefined>();
  useEffect(() => onAuthStateChanged(firebaseAuth!, setUser), []);

  if (user === undefined) {
    return (
      <main className="auth-main min-h-dvh">
        <p role="status">Checking your account…</p>
      </main>
    );
  }
  if (!user) return <FirebaseLogin />;
  return (
    <VerifiedAccount key={user.uid} user={user}>
      {children}
    </VerifiedAccount>
  );
}

function VerifiedAccount({
  user,
  children,
}: {
  user: User;
  children: ReactNode;
}) {
  const [verified, setVerified] = useState(user.emailVerified);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  if (hasPassword(user) && !verified)
    return (
      <main className="auth-main min-h-dvh">
        <section className="auth-form form">
          <BrandLogo />
          <h1>Verify your email</h1>
          <p>Check {user.email} for a verification link, then return here.</p>
          <div className="row wrap">
            <button
              className="btn primary"
              disabled={busy}
              onClick={() => void run(true)}
            >
              I verified my email
            </button>
            <button
              className="btn"
              disabled={busy}
              onClick={() => void run(false)}
            >
              Resend verification email
            </button>
            <button
              className="btn"
              disabled={busy}
              onClick={() =>
                void signOutAccount().catch(() =>
                  setMessage("Sign-out failed."),
                )
              }
            >
              Sign out
            </button>
          </div>
          <form
            className="form"
            onSubmit={(event) => {
              event.preventDefault();
              const value = String(
                new FormData(event.currentTarget).get("verification"),
              ).trim();
              void run(true, value);
            }}
          >
            <Field label="Verification link or action code">
              <input
                name="verification"
                required
                maxLength={4096}
                autoComplete="one-time-code"
                disabled={busy}
              />
            </Field>
            <button className="btn" disabled={busy}>
              Verify email
            </button>
          </form>
          <p role="status">{message}</p>
        </section>
      </main>
    );
  async function run(check: boolean, input?: string) {
    setBusy(true);
    setMessage("");
    try {
      if (check) {
        if (input) {
          const code = /^https?:/i.test(input)
            ? new URL(input).searchParams.get("oobCode")
            : input;
          if (!code) {
            setMessage(
              "Paste the verification link from your email or its action code.",
            );
            return;
          }
          const action = await checkActionCode(firebaseAuth!, code);
          if (
            action.operation !== ActionCodeOperation.VERIFY_EMAIL ||
            action.data.email?.toLowerCase() !== user.email?.toLowerCase()
          ) {
            setMessage("That verification code does not match this account.");
            return;
          }
          await applyActionCode(firebaseAuth!, code);
        }
        await reload(user);
        if (!user.emailVerified) {
          setMessage("Email verification is still pending.");
          return;
        }
        await user.getIdToken(true);
        setVerified(true);
      } else {
        await sendEmailVerification(user);
        setMessage("Verification email sent. Check your inbox or spam folder.");
      }
    } catch (failure) {
      setMessage(authError(failure));
    } finally {
      setBusy(false);
    }
  }
  return (
    <CloudWorkspace key={user.uid} user={user}>
      {children}
    </CloudWorkspace>
  );
}

function FirebaseLogin() {
  const [mode, setMode] = useState<"login" | "register" | "reset">("login");
  const [email, setEmail] = useState("");
  const [registrationPassword, setRegistrationPassword] = useState("");
  const [existingEmail, setExistingEmail] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const isReset = mode === "reset";
  const isRegister = mode === "register";
  const heading = isReset
    ? "Reset your password"
    : isRegister
      ? "Create your account"
      : "Welcome back";

  function changeMode(next: typeof mode) {
    setMode(next);
    setRegistrationPassword("");
    setExistingEmail(false);
    setShowPassword(false);
    setError("");
    setNotice("");
  }

  async function run(action: () => Promise<unknown>) {
    if (busy) return;
    setExistingEmail(false);
    setError("");
    setNotice("");
    setBusy(true);
    try {
      await action();
    } catch (failure) {
      setExistingEmail(
        isRegister && errorCode(failure) === "auth/email-already-in-use",
      );
      setError(authError(failure));
    } finally {
      setBusy(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = String(
      new FormData(event.currentTarget).get("password") ?? "",
    );
    if (isRegister && !acceptsPassword(password)) {
      setError(
        "Meet all five password requirements before creating an account.",
      );
      return;
    }
    void run(async () => {
      const auth = firebaseAuth!;
      if (isReset) {
        await sendPasswordResetEmail(auth, email.trim());
        setNotice(
          "If an account uses that email, you'll receive a password reset link.",
        );
      } else if (isRegister) {
        const { user } = await createUserWithEmailAndPassword(
          auth,
          email.trim(),
          password,
        );
        await sendEmailVerification(user);
      } else {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      }
    });
  }

  return (
    <div className="auth-page auth-page--preview">
      <main className="auth-main">
        <section className="auth-form" aria-labelledby="account-heading">
          <div className="auth-mobile-brand">
            <BrandLogo />
          </div>
          <h1 id="account-heading">{heading}</h1>
          <p className="auth-form-intro">
            {isReset
              ? "Enter your email to get a password reset link."
              : isRegister
                ? "Sign up to start planning your coursework."
                : "Sign in to see your tasks, classes, and study plan."}
          </p>
          {!isReset && (
            <div className="auth-mode" role="group" aria-label="Account action">
              <button
                type="button"
                className={isRegister ? "btn" : "btn primary"}
                aria-pressed={!isRegister}
                disabled={busy}
                onClick={() => changeMode("login")}
              >
                Sign in
              </button>
              <button
                type="button"
                className={isRegister ? "btn primary" : "btn"}
                aria-pressed={isRegister}
                disabled={busy}
                onClick={() => changeMode("register")}
              >
                Register
              </button>
            </div>
          )}
          <form className="form" onSubmit={submit}>
            <div className="field">
              <label htmlFor="account-email">Email address</label>
              <input
                id="account-email"
                type="email"
                autoComplete="email"
                value={email}
                autoCapitalize="none"
                onChange={(event) => setEmail(event.currentTarget.value)}
                required
                disabled={busy}
              />
            </div>
            {!isReset && (
              <div className="field">
                <label htmlFor="account-password">Password</label>
                <input
                  key={mode}
                  required
                  id="account-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  minLength={isRegister ? 12 : undefined}
                  onChange={
                    isRegister
                      ? (event) =>
                          setRegistrationPassword(event.currentTarget.value)
                      : undefined
                  }
                  autoComplete={
                    isRegister ? "new-password" : "current-password"
                  }
                  aria-describedby={isRegister ? "password-hint" : undefined}
                  disabled={busy}
                />
                <button
                  type="button"
                  className="text-link password-visibility"
                  aria-controls="account-password"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? "Hide password" : "Show password"}
                </button>
                {isRegister && (
                  <PasswordStrength
                    id="password-hint"
                    value={registrationPassword}
                  />
                )}
              </div>
            )}
            <button
              className="btn primary full"
              disabled={busy}
              aria-busy={busy}
            >
              {busy && <span className="auth-spinner" aria-hidden="true" />}
              {busy
                ? "Please wait…"
                : isReset
                  ? "Send reset link"
                  : isRegister
                    ? "Create account"
                    : "Sign in"}
            </button>
          </form>
          {mode === "login" && (
            <button
              className="btn full"
              disabled={busy}
              onClick={() =>
                void run(() => {
                  const provider = new GoogleAuthProvider();
                  provider.setCustomParameters({ prompt: "select_account" });
                  return signInWithPopup(firebaseAuth!, provider);
                })
              }
            >
              Continue with Google
            </button>
          )}
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          {existingEmail && (
            <div className="row wrap">
              <button
                type="button"
                className="btn"
                onClick={() => changeMode("login")}
              >
                Sign in with this email
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => changeMode("reset")}
              >
                Reset password
              </button>
            </div>
          )}
          {notice && <p role="status">{notice}</p>}
          <div className="auth-footer flex flex-wrap gap-4">
            {isReset && (
              <button
                type="button"
                disabled={busy}
                className="text-link"
                onClick={() => changeMode("login")}
              >
                Back to sign in
              </button>
            )}
            {mode === "login" && (
              <button
                type="button"
                disabled={busy}
                className="text-link"
                onClick={() => changeMode("reset")}
              >
                Forgot password?
              </button>
            )}
          </div>
        </section>
      </main>
      <AuthPreview mode={mode} />
    </div>
  );
}

function errorCode(failure: unknown) {
  return failure && typeof failure === "object" && "code" in failure
    ? failure.code
    : "";
}

function authError(failure: unknown) {
  switch (errorCode(failure)) {
    case "auth/invalid-credential":
      return "That email or password didn't match. Check your details or reset your password.";
    case "auth/email-already-in-use":
      return "An account already uses this email.";
    case "auth/user-not-found":
      return "If an account uses that email, request a password reset from the sign-in page.";
    case "auth/password-does-not-meet-requirements":
    case "auth/weak-password":
      return "Choose a stronger password.";
    case "auth/unauthorized-domain":
      return "This website domain hasn't been authorized in Firebase.";
    case "auth/operation-not-allowed":
      return "This sign-in method hasn't been enabled in Firebase.";
    case "auth/invalid-action-code":
    case "auth/expired-action-code":
      return "This verification link or code is invalid or expired. Request a new email.";
    case "auth/popup-closed-by-user":
      return "The Google sign-in window was closed. You can try again.";
    case "auth/popup-blocked":
      return "Allow pop-ups for StudyTrack, then try Google sign-in again.";
    case "auth/account-exists-with-different-credential":
      return "Sign in using the method you originally used for this email.";
    case "auth/network-request-failed":
      return "Couldn't reach Firebase. Check your connection and try again.";
    case "auth/too-many-requests":
      return "Too many attempts. Wait a moment and try again.";
    default:
      return "The account request couldn't be completed. Please try again.";
  }
}

function CloudWorkspace({
  user,
  children,
}: {
  user: User;
  children: ReactNode;
}) {
  const [workspace, setWorkspace] =
    useState<Awaited<ReturnType<typeof loadWorkspace>>>();
  const [error, setError] = useState("");
  const [attempt, retry] = useState(0);

  useEffect(() => {
    if (!cloud) return;
    let active = true;
    loadWorkspace(user.uid).then(
      (result) => {
        if (active) setWorkspace(result);
      },
      (failure: unknown) => {
        if (active)
          setError(
            failure instanceof Error
              ? failure.message
              : "Your workspace couldn't be opened.",
          );
      },
    );
    return () => {
      active = false;
    };
  }, [attempt, user.uid]);

  const [savingProfile, setSavingProfile] = useState(false);
  const profile = workspace?.data.profile;
  if (
    workspace &&
    profile &&
    (!profile.university || !profile.course || !profile.year)
  ) {
    const initial = workspace;
    return (
      <main className="auth-main min-h-dvh">
        <form
          className="auth-form form"
          onSubmit={async (event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            const name = String(form.get("name")).trim();
            const university = String(form.get("university")).trim();
            const course = String(form.get("course")).trim();
            const year = String(form.get("year")).trim();
            if (!name || !university || !course || !year) {
              setError("Complete all profile fields.");
              return;
            }
            setSavingProfile(true);
            setError("");
            const data = {
              ...initial.data,
              profile: { ...profile, name, university, course, year },
            };
            try {
              const revision = await saveWorkspace(
                user.uid,
                data,
                initial.revision,
              );
              setWorkspace({ data, revision });
            } catch (failure) {
              setError(
                failure instanceof Error
                  ? failure.message
                  : "Your profile could not be saved.",
              );
            } finally {
              setSavingProfile(false);
            }
          }}
        >
          <BrandLogo />
          <h1>Complete your student profile</h1>
          <p>These details appear in your StudyTrack profile settings.</p>
          <Field label="Full name">
            <input
              name="name"
              autoComplete="name"
              required
              maxLength={100}
              defaultValue={profile.name === "Student" ? "" : profile.name}
            />
          </Field>
          <Field label="Account email">
            <input readOnly value={user.email ?? profile.email} />
          </Field>
          <Field label="School or university">
            <input
              name="university"
              required
              maxLength={120}
              defaultValue={profile.university}
            />
          </Field>
          <Field label="Program or course">
            <input
              name="course"
              required
              maxLength={120}
              defaultValue={profile.course}
            />
          </Field>
          <Field label="Year level">
            <input
              name="year"
              required
              maxLength={40}
              defaultValue={profile.year}
              placeholder="e.g. 3rd Year"
            />
          </Field>
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          <button className="btn primary" disabled={savingProfile}>
            {savingProfile ? "Saving..." : "Save profile and continue"}
          </button>
          <button
            className="btn"
            type="button"
            disabled={savingProfile}
            onClick={() =>
              void signOutAccount().catch(() => setError("Sign-out failed."))
            }
          >
            Sign out
          </button>
        </form>
      </main>
    );
  }

  if (workspace)
    return (
      <AppProvider online={{ ...workspace, userId: user.uid }}>
        {children}
      </AppProvider>
    );
  return (
    <main className="auth-main min-h-dvh">
      {!cloud || error ? (
        <section className="auth-form">
          <h1>{cloud ? "Workspace unavailable" : "You're signed in"}</h1>
          <p role={error ? "alert" : undefined}>
            {error ||
              "Connect the online database to open your StudyTrack workspace."}
          </p>
          <div className="row wrap">
            {cloud && (
              <button
                type="button"
                className="btn primary"
                onClick={() => {
                  setError("");
                  retry(attempt + 1);
                }}
              >
                Retry
              </button>
            )}
            <button
              type="button"
              className="btn"
              onClick={() =>
                void signOutAccount().catch(() =>
                  setError("Sign-out failed. Please try again."),
                )
              }
            >
              Sign out
            </button>
          </div>
        </section>
      ) : (
        <p role="status">Opening your workspace…</p>
      )}
    </main>
  );
}
