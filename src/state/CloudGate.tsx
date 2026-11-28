import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  type User,
} from "@firebase/auth";
import BrandLogo from "../components/BrandLogo";
import { AppProvider } from "./AppContext";
import { cloud, loadWorkspace } from "../services/cloud";
import { firebaseAuth, signOutAccount } from "../services/firebase";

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
    <CloudWorkspace key={user.uid} user={user}>
      {children}
    </CloudWorkspace>
  );
}

function FirebaseLogin() {
  const [mode, setMode] = useState<"login" | "register" | "reset">("login");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const isReset = mode === "reset";
  const isRegister = mode === "register";
  const heading = isReset
    ? "Reset your password"
    : isRegister
      ? "Create your account"
      : "Sign in to StudyTrack";

  function changeMode(next: typeof mode) {
    setMode(next);
    setError("");
    setNotice("");
  }

  async function run(action: () => Promise<unknown>) {
    setError("");
    setNotice("");
    setBusy(true);
    try {
      await action();
    } catch (failure) {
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
    void run(async () => {
      const auth = firebaseAuth!;
      if (isReset) {
        await sendPasswordResetEmail(auth, email.trim());
        setNotice(
          "If an account uses that email, you'll receive a password reset link.",
        );
      } else if (isRegister) {
        await createUserWithEmailAndPassword(auth, email.trim(), password);
      } else {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      }
    });
  }

  return (
    <div className="auth-page">
      <aside className="auth-story auth-story--account">
        <div className="auth-story-copy">
          <h2>Keep your studies in one place.</h2>
          <p>
            Plan your work, revisit lessons, and find support when you need it.
          </p>
        </div>
        <BrandLogo />
      </aside>
      <main className="auth-main">
        <section className="auth-form" aria-labelledby="account-heading">
          <div className="auth-mobile-brand">
            <BrandLogo />
          </div>
          <h1 id="account-heading">{heading}</h1>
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
                  type="password"
                  minLength={isRegister ? 8 : undefined}
                  autoComplete={
                    isRegister ? "new-password" : "current-password"
                  }
                  aria-describedby={isRegister ? "password-hint" : undefined}
                  disabled={busy}
                />
                {isRegister && (
                  <small id="password-hint">Use at least 8 characters.</small>
                )}
              </div>
            )}
            <button className="btn primary full" disabled={busy}>
              {busy
                ? "Please wait…"
                : isReset
                  ? "Send reset link"
                  : isRegister
                    ? "Create account"
                    : "Sign in"}
            </button>
          </form>
          {!isReset && (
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
          {notice && <p role="status">{notice}</p>}
          <div className="auth-footer flex flex-wrap gap-4">
            <button
              type="button"
              disabled={busy}
              className="text-link"
              onClick={() =>
                changeMode(mode === "login" ? "register" : "login")
              }
            >
              {mode === "login" ? "Create an account" : "Back to sign in"}
            </button>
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
    </div>
  );
}

function authError(failure: unknown) {
  const code =
    failure && typeof failure === "object" && "code" in failure
      ? failure.code
      : "";
  switch (code) {
    case "auth/invalid-credential":
      return "That email or password didn't match. Check your details or reset your password.";
    case "auth/email-already-in-use":
      return "You can sign in with this email or reset your password.";
    case "auth/user-not-found":
      return "If an account uses that email, request a password reset from the sign-in page.";
    case "auth/weak-password":
      return "Choose a stronger password.";
    case "auth/unauthorized-domain":
      return "This website domain hasn't been authorized in Firebase.";
    case "auth/operation-not-allowed":
      return "This sign-in method hasn't been enabled in Firebase.";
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
