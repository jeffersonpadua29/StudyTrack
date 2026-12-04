import PasswordStrength from "../components/PasswordStrength";
import { LockKeyhole } from "lucide-react";
import { acceptsPassword } from "../lib/password";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import {
  createUserWithEmailAndPassword,
  reload,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  type User,
} from "@firebase/auth";
import AuthPreview from "../components/AuthPreview";
import BrandLogo from "../components/BrandLogo";
import DeleteAccount from "../components/DeleteAccount";
import googleSignInLogo from "../assets/google-sign-in.png";
import { Field } from "../components/ui";
import { AppProvider } from "./AppContext";
import {
  AccountFunctionError,
  cloud,
  loadWorkspace,
  saveWorkspace,
} from "../services/cloud";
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
  const [deliveryError, setDeliveryError] = useState<{
    uid: string;
    message: string;
  }>();
  useEffect(() => onAuthStateChanged(firebaseAuth!, setUser), []);

  if (user === undefined) {
    return (
      <main className="auth-main min-h-dvh">
        <WorkspaceLoading message="Checking your account…" />
      </main>
    );
  }
  if (!user)
    return <FirebaseLogin onVerificationDeliveryError={setDeliveryError} />;
  return (
    <VerifiedAccount
      key={user.uid}
      user={user}
      deliveryError={
        deliveryError?.uid === user.uid ? deliveryError.message : ""
      }
    >
      {children}
    </VerifiedAccount>
  );
}

function VerifiedAccount({
  user,
  children,
  deliveryError,
}: {
  user: User;
  children: ReactNode;
  deliveryError: string;
}) {
  const [verified, setVerified] = useState(user.emailVerified);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string>();
  const needsVerification = hasPassword(user) && !verified;

  useEffect(() => {
    if (!needsVerification || busy) return;
    let active = true;
    async function checkInboxVerification() {
      try {
        await reload(user);
        if (!active || !user.emailVerified) return;
        await user.getIdToken(true);
        if (active) setVerified(true);
      } catch {
        // The manual verification check remains available.
      }
    }
    window.addEventListener("focus", checkInboxVerification);
    return () => {
      active = false;
      window.removeEventListener("focus", checkInboxVerification);
    };
  }, [busy, needsVerification, user]);

  async function run(action: "resend" | "check") {
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      await reload(user);
      if (user.emailVerified) {
        await user.getIdToken(true);
        setVerified(true);
      } else if (action === "resend") {
        await sendEmailVerification(user);
        setMessage("Verification email sent. Check your inbox or spam folder.");
      } else {
        setMessage("Open the verification link in your email, then try again.");
      }
    } catch (failure) {
      setMessage(authError(failure));
    } finally {
      setBusy(false);
    }
  }

  if (needsVerification) {
    return (
      <main className="auth-main verification-page">
        <section
          className="auth-form verification-card"
          aria-labelledby="verification-heading"
        >
          <BrandLogo />
          <header>
            <h1 id="verification-heading">Check your email</h1>
            <p>
              Open the verification link sent to <strong>{user.email}</strong>{" "}
              to finish signing up.
            </p>
          </header>
          <div className="verification-form" aria-busy={busy}>
            <button
              type="button"
              className="btn primary"
              disabled={busy}
              onClick={() => void run("check")}
            >
              I’ve verified my email
            </button>
            <div className="verification-actions">
              <button
                type="button"
                className="text-link"
                disabled={busy}
                onClick={() => void run("resend")}
              >
                Resend verification email
              </button>
              <button
                type="button"
                className="text-link"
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
            {(busy || (message ?? deliveryError)) && (
              <p className="verification-status" role="status">
                {busy ? "Please wait..." : (message ?? deliveryError)}
              </p>
            )}
          </div>
        </section>
      </main>
    );
  }
  return (
    <CloudWorkspace key={user.uid} user={user}>
      {children}
    </CloudWorkspace>
  );
}

function FirebaseLogin({
  onVerificationDeliveryError,
}: {
  onVerificationDeliveryError: (failure: {
    uid: string;
    message: string;
  }) => void;
}) {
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
      const hasSignupRecord =
        isRegister && errorCode(failure) === "auth/email-already-in-use";
      setExistingEmail(hasSignupRecord);
      setError(
        hasSignupRecord
          ? "This email was already used to start signing up. Sign in to continue. If verification is pending, you can resend the verification email."
          : authError(failure),
      );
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
        try {
          await sendEmailVerification(user);
        } catch (failure) {
          onVerificationDeliveryError({
            uid: user.uid,
            message: authError(failure),
          });
        }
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
              type="button"
              className="btn full google-sign-in"
              disabled={busy}
              onClick={() =>
                void run(() => {
                  const provider = new GoogleAuthProvider();
                  provider.setCustomParameters({ prompt: "select_account" });
                  return signInWithPopup(firebaseAuth!, provider);
                })
              }
            >
              <img src={googleSignInLogo} alt="" width={20} height={20} />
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
                Sign in to continue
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
      <AuthPreview />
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
      return "This email link is invalid or expired. Request a new email.";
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
  const [deletionPending, setDeletionPending] = useState(false);

  useEffect(() => {
    if (!cloud) return;
    let active = true;
    loadWorkspace(user.uid).then(
      (result) => {
        if (active) setWorkspace(result);
      },
      (failure: unknown) => {
        if (
          active &&
          failure instanceof AccountFunctionError &&
          failure.status === 410
        )
          setDeletionPending(true);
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
          <Field
            label="Account email"
            hint="This is the email you signed in with."
          >
            <span className="locked-account-email">
              <input
                type="email"
                readOnly
                autoComplete="email"
                value={user.email ?? profile.email}
              />
              <LockKeyhole size={17} aria-hidden="true" />
            </span>
          </Field>
          <Field label="Full name">
            <input
              name="name"
              autoComplete="name"
              required
              maxLength={100}
              defaultValue={profile.name === "Student" ? "" : profile.name}
            />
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
            {deletionPending ? (
              <DeleteAccount user={user} pending />
            ) : (
              cloud && (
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
              )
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
        <WorkspaceLoading message="Opening your workspace…" />
      )}
    </main>
  );
}

function WorkspaceLoading({ message }: { message: string }) {
  return (
    <div className="workspace-loading" role="status">
      <img
        src={`${import.meta.env.BASE_URL}icons/studytrack-192.png`}
        alt=""
        width={64}
        height={64}
      />
      <p>{message}</p>
      <div className="workspace-loading-dots" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
    </div>
  );
}
