import PasswordStrength from "../components/PasswordStrength";
import { acceptsPassword } from "../lib/password";
import {
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword,
} from "@firebase/auth";
import { firebaseAuth, hasPassword } from "../services/firebase";
import { readTheme, setTheme, type ThemePreference } from "../lib/theme";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Check,
  ChevronDown,
  Upload,
  LogOut,
  ShieldCheck,
} from "lucide-react";
import { useApp } from "../state/AppContext";
import { Avatar, Field, Modal, PageHeading } from "../components/ui";
import { createSeed } from "../data/seed";
import AuthPreview from "../components/AuthPreview";
import DeleteAccount from "../components/DeleteAccount";
import BrandLogo from "../components/BrandLogo";
import ProfileSuggestion from "../components/ProfileSuggestion";
import { invokeAccountFunction } from "../services/cloud";

const AVATAR_LIMIT = 5 * 1024 * 1024;

async function demoAvatar(file: File) {
  const image = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 512 / Math.max(image.width, image.height));
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("The photo could not be prepared.");
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/webp", 0.85);
  } finally {
    image.close();
  }
}
export function Profile() {
  const { data, update, toast, online } = useApp();
  const [photo, setPhoto] = useState<File | null>();
  const [preview, setPreview] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const avatar = photo === null ? "" : photo ? preview : data.profile.avatar;

  useEffect(() => {
    if (!photo) return;
    const url = URL.createObjectURL(photo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);
  return (
    <>
      <PageHeading
        title="Your profile"
        description="A familiar face in your academic community."
      />
      <section
        className="panel settings-panel profile-panel"
        aria-label="Profile editor"
      >
        <form
          className="form"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!window.confirm("Apply changes to your profile?")) return;
            const f = new FormData(e.currentTarget);
            const name = String(f.get("name")).trim();
            if (!name) {
              setError("Enter your name.");
              return;
            }
            const university = String(f.get("university")).trim();
            const course = String(f.get("course")).trim();
            setBusy(true);
            setError("");
            try {
              let nextAvatar = photo === null ? "" : data.profile.avatar;
              if (
                online &&
                (university !== data.profile.university ||
                  course !== data.profile.course)
              ) {
                await invokeAccountFunction("study-profile", {
                  action: "saveCatalog",
                  university,
                  course,
                });
              }
              if (photo) {
                if (online) {
                  const upload = new FormData();
                  upload.set("avatar", photo);
                  nextAvatar = (
                    await invokeAccountFunction<{ url: string }>(
                      "study-profile",
                      upload,
                    )
                  ).url;
                } else {
                  nextAvatar = await demoAvatar(photo);
                }
              }
              if (
                photo === null &&
                online &&
                data.profile.avatar.includes("/studytrack-avatars/")
              ) {
                await invokeAccountFunction("study-profile", {
                  action: "removeAvatar",
                });
              }
              update((d) => ({
                ...d,
                profile: {
                  ...d.profile,
                  name,
                  email: String(f.get("email")),
                  university,
                  course,
                  year: String(f.get("year")),
                  avatar: nextAvatar,
                },
                notes: d.notes.map((n) =>
                  n.author === d.profile.name ? { ...n, author: name } : n,
                ),
                announcements: d.announcements.map((a) =>
                  a.author === d.profile.name ? { ...a, author: name } : a,
                ),
              }));
              setPhoto(undefined);
              toast("Profile updated.");
            } catch (failure) {
              setError(
                failure instanceof Error
                  ? failure.message
                  : "The profile could not be saved.",
              );
            } finally {
              setBusy(false);
            }
          }}
        >
          <div className="profile-photo">
            <Avatar name={data.profile.name} image={avatar} size="large" />
            <div>
              <h2>Profile picture</h2>
              <p className="helper">JPG, PNG, or WebP. Up to 5 MB.</p>
              <div className="profile-photo-actions">
                <label className="btn small upload-btn">
                  <Upload size={15} />
                  Upload photo
                  <input
                    type="file"
                    disabled={busy}
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = "";
                      if (!file) return;
                      if (
                        file.size > AVATAR_LIMIT ||
                        !["image/png", "image/jpeg", "image/webp"].includes(
                          file.type,
                        )
                      ) {
                        setError(
                          "Choose a JPG, PNG, or WebP image of 5 MB or smaller.",
                        );
                        return;
                      }
                      setError("");
                      setPhoto(file);
                    }}
                  />
                </label>
                {avatar && (
                  <button
                    className="btn small"
                    type="button"
                    disabled={busy}
                    onClick={() => setPhoto(null)}
                  >
                    Remove photo
                  </button>
                )}
              </div>
            </div>
          </div>
          <div className="form-grid">
            <Field label="Full name">
              <input
                name="name"
                required
                defaultValue={data.profile.name}
                autoComplete="name"
              />
            </Field>
            <Field label="Email address">
              <input
                name="email"
                type="email"
                required
                defaultValue={data.profile.email}
                autoComplete="email"
              />
            </Field>
            <ProfileSuggestion
              name="university"
              label="School or university"
              initial={data.profile.university}
              online={online}
            />
            <ProfileSuggestion
              name="course"
              label="Course or program"
              initial={data.profile.course}
              online={online}
            />
            <Field label="Year level">
              <input
                name="year"
                maxLength={40}
                defaultValue={data.profile.year}
              />
            </Field>
          </div>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <div className="modal-actions">
            <button className="btn primary" disabled={busy}>
              {busy ? "Saving profile…" : "Save profile"}
            </button>
          </div>
        </form>
      </section>
    </>
  );
}
function PasswordSettings() {
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const user = firebaseAuth?.currentUser;
  if (!user?.email || !hasPassword(user)) return null;
  const account = user;
  return (
    <details className="panel password-settings">
      <summary>
        <span>Change password</span>
        <ChevronDown size={19} aria-hidden="true" />
      </summary>
      <form
        className="form"
        onSubmit={async (event) => {
          event.preventDefault();
          const form = event.currentTarget;
          const values = new FormData(form);
          const current = String(values.get("current"));
          const next = String(values.get("next"));
          if (!acceptsPassword(next)) {
            setStatus("Meet all five password requirements.");
            return;
          }
          if (next !== values.get("confirm")) {
            setStatus("New passwords don't match.");
            return;
          }
          if (!window.confirm("Change your StudyTrack password?")) return;
          setBusy(true);
          setStatus("");
          try {
            await reauthenticateWithCredential(
              account,
              EmailAuthProvider.credential(account.email!, current),
            );
            await updatePassword(account, next);
            form.reset();
            setPassword("");
            setStatus("Your password was changed.");
          } catch {
            setStatus(
              "Password change failed. Check your current password and try again.",
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        <Field label="Current password">
          <input
            name="current"
            type="password"
            autoComplete="current-password"
            required
          />
        </Field>
        <Field label="New password">
          <input
            name="next"
            value={password}
            onChange={(event) => setPassword(event.currentTarget.value)}
            aria-describedby="new-password-rules"
            type="password"
            autoComplete="new-password"
            minLength={12}
            required
          />
        </Field>
        <PasswordStrength id="new-password-rules" value={password} />
        <Field label="Confirm new password">
          <input
            name="confirm"
            type="password"
            autoComplete="new-password"
            minLength={12}
            required
          />
        </Field>
        <button className="btn primary" disabled={busy} aria-busy={busy}>
          {busy && <span className="auth-spinner" aria-hidden="true" />}
          {busy ? "Changing password…" : "Change password"}
        </button>
        <p role="status">{status}</p>
      </form>
    </details>
  );
}

export function Settings() {
  const { data, update, toast, online, signOut } = useApp();
  const [theme, selectTheme] = useState(readTheme);
  const [reset, setReset] = useState(false);
  const navigate = useNavigate();
  const toggles = [
    {
      key: "deadlines" as const,
      title: "Deadline reminders",
      desc: "Keep approaching due dates on your radar.",
    },
    {
      key: "announcements" as const,
      title: "Class announcements",
      desc: "Stay informed when your instructors post updates.",
    },
    {
      key: "reminders" as const,
      title: "Peer reminders",
      desc: "Receive study reminders from your classmates.",
    },
    {
      key: "progress" as const,
      title: "Share my class progress",
      desc: "Allow classmates to see your completion progress.",
    },
    {
      key: "leaderboard" as const,
      title: "Join demo class leaderboards",
      desc: "Include your name and points in demo class rankings.",
    },
  ];
  return (
    <>
      <PageHeading
        title="Settings"
        description="Make this workspace work for you."
      />
      <div className="settings-layout">
        <section className="panel settings-panel panel-padding">
          <h2>{online ? "Online account" : "Demo account"}</h2>
          <p className="helper">
            {online
              ? "Your workspace is saved to your account and available across devices."
              : "This demo saves changes in this browser."}
          </p>
          <div className="row wrap">
            <Link className="btn" to="/profile">
              Edit profile
            </Link>
            <button
              className="btn"
              onClick={async () => {
                if (await signOut()) navigate("/login");
              }}
            >
              <LogOut size={16} />
              {online ? "Sign out" : "Leave demo"}
            </button>
            {!online && (
              <button className="btn danger" onClick={() => setReset(true)}>
                Reset demo data
              </button>
            )}
          </div>
        </section>
        <section className="panel panel-padding appearance-panel">
          <h2>Appearance</h2>
          <Field label="Color theme">
            <select
              value={theme}
              onChange={(event) => {
                const value = event.currentTarget.value as ThemePreference;
                selectTheme(value);
                setTheme(value);
              }}
            >
              <option value="light">Light</option>
              <option value="dark">Dark</option>
              <option value="system">Match device</option>
            </select>
          </Field>
        </section>
        <section className="panel settings-panel">
          <div className="panel-padding">
            <h2>Notifications & privacy</h2>
            <p className="helper">
              Preferences apply inside StudyTrack. Email and push notifications
              are unavailable.
            </p>
          </div>
          {toggles
            .filter((t) => !online || t.key !== "leaderboard")
            .map((t) => (
              <div className="setting-row" key={t.key}>
                <div>
                  <strong id={`${t.key}-label`}>{t.title}</strong>
                  <p>{t.desc}</p>
                </div>
                <button
                  role="switch"
                  aria-checked={data.settings[t.key]}
                  aria-labelledby={`${t.key}-label`}
                  className={`switch ${data.settings[t.key] ? "on" : ""}`}
                  onClick={() => {
                    update((d) => ({
                      ...d,
                      settings: { ...d.settings, [t.key]: !d.settings[t.key] },
                    }));
                    toast("Preference saved.");
                  }}
                >
                  <span />
                </button>
              </div>
            ))}
          <div className="setting-row">
            <div>
              <strong>Daily study capacity</strong>
              <p>Days above this limit are flagged in your planner.</p>
            </div>
            <select
              aria-label="Daily study capacity"
              value={data.settings.dailyHours}
              onChange={(e) => {
                update((d) => ({
                  ...d,
                  settings: {
                    ...d.settings,
                    dailyHours: Number(e.target.value),
                  },
                }));
                toast("Daily study capacity updated.");
              }}
            >
              {[1, 2, 3, 4, 5, 6, 7, 8].map((h) => (
                <option key={h} value={h}>
                  {h} hours
                </option>
              ))}
            </select>
          </div>
        </section>
        {online && <PasswordSettings />}
        {online && firebaseAuth?.currentUser && (
          <section className="panel panel-padding">
            <h2>Delete account</h2>
            <p className="helper">
              Permanently remove your StudyTrack account and its saved data.
            </p>
            <DeleteAccount user={firebaseAuth.currentUser} />
          </section>
        )}
      </div>
      {reset && (
        <Modal
          title="Reset this demo workspace?"
          onClose={() => setReset(false)}
        >
          <div className="form">
            <p>
              This removes your locally created tasks, notes, classes, sessions,
              and profile changes, then restores the sample data.
            </p>
            <div className="modal-actions">
              <button className="btn" onClick={() => setReset(false)}>
                Keep my changes
              </button>
              <button
                className="btn danger"
                onClick={() => {
                  update(() => createSeed());
                  setReset(false);
                  toast("Demo workspace reset.");
                  navigate("/");
                }}
              >
                Reset demo
              </button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
export function Auth({
  mode,
}: {
  mode: "login" | "register" | "forgot" | "setup";
}) {
  const { data, update, toast } = useApp();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const title = {
    login: "Welcome back.",
    register: "Make room for progress.",
    forgot: "Let’s get you back in.",
    setup: "Make yourself at home.",
  }[mode];
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    await new Promise((r) => setTimeout(r, 350));
    setBusy(false);
    if (mode === "forgot") {
      setSent(true);
      return;
    }
    update((d) => ({
      ...d,
      signedIn: true,
      profile: {
        ...d.profile,
        ...(mode === "register" || mode === "setup"
          ? { name: String(f.get("name")).trim() }
          : {}),
        ...(mode === "register" ? { email: String(f.get("email")) } : {}),
        ...(mode === "setup"
          ? {
              university: String(f.get("university")),
              course: String(f.get("course")),
            }
          : {}),
      },
    }));
    toast(
      mode === "register"
        ? "Demo profile created."
        : "Welcome to your demo workspace.",
    );
    navigate(mode === "register" ? "/setup" : "/");
  }
  return (
    <div className="auth-page auth-page--preview">
      <main className="auth-main">
        <div className="auth-form">
          <div className="auth-mobile-brand">
            <BrandLogo />
          </div>
          <h1>{title}</h1>
          <p className="muted">
            {mode === "forgot"
              ? "Enter your email to preview the password recovery flow."
              : mode === "setup"
                ? "Tell your classmates a little about yourself."
                : "Your academic workspace is ready when you are."}
          </p>
          {(mode === "login" || mode === "register") && (
            <nav className="auth-mode" aria-label="Account action">
              <Link
                className={mode === "login" ? "btn primary" : "btn"}
                aria-current={mode === "login" ? "page" : undefined}
                to="/login"
              >
                Sign in
              </Link>
              <Link
                className={mode === "register" ? "btn primary" : "btn"}
                aria-current={mode === "register" ? "page" : undefined}
                to="/register"
              >
                Register
              </Link>
            </nav>
          )}
          <div className="demo-notice">
            <ShieldCheck size={18} />
            <span>
              Frontend demo. No real account or password is created. Use sample
              details.
            </span>
          </div>
          {sent ? (
            <div className="success-message">
              <Check size={28} />
              <h2>Recovery preview complete</h2>
              <p>No email was sent in the demo.</p>
              <Link className="btn primary" to="/login">
                Back to sign in
              </Link>
            </div>
          ) : (
            <form onSubmit={submit} className="form">
              {(mode === "register" || mode === "setup") && (
                <Field label="Full name">
                  <input
                    required
                    name="name"
                    autoComplete="name"
                    defaultValue={mode === "setup" ? data.profile.name : ""}
                  />
                </Field>
              )}
              {mode !== "setup" && (
                <Field label="Email address">
                  <input
                    required
                    name="email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@university.edu"
                  />
                </Field>
              )}
              {(mode === "login" || mode === "register") && (
                <Field
                  label="Demo password"
                  hint={
                    mode === "register"
                      ? "At least 8 characters. This value is never saved."
                      : undefined
                  }
                >
                  <input
                    required
                    name="password"
                    type="password"
                    minLength={mode === "register" ? 8 : 1}
                    autoComplete={
                      mode === "register" ? "new-password" : "current-password"
                    }
                  />
                </Field>
              )}
              {mode === "setup" && (
                <>
                  <Field label="University">
                    <input
                      name="university"
                      required
                      defaultValue={data.profile.university}
                    />
                  </Field>
                  <Field label="Course">
                    <input
                      name="course"
                      required
                      defaultValue={data.profile.course}
                    />
                  </Field>
                </>
              )}
              {mode === "login" && (
                <Link className="text-link auth-forgot" to="/forgot-password">
                  Forgot password?
                </Link>
              )}
              <button className="btn primary full" disabled={busy}>
                {busy
                  ? "Opening workspace..."
                  : mode === "login"
                    ? "Sign in to demo"
                    : mode === "register"
                      ? "Create demo profile"
                      : mode === "forgot"
                        ? "Preview recovery"
                        : "Save and continue"}
                <ArrowRight size={16} />
              </button>
              {mode === "login" && (
                <button
                  type="button"
                  className="btn full"
                  onClick={() => {
                    update((d) => ({ ...d, signedIn: true }));
                    navigate("/");
                  }}
                >
                  Explore demo workspace
                </button>
              )}
            </form>
          )}
          <p className="auth-footer">
            {mode === "login" ? (
              <>
                New here? <Link to="/register">Create a demo profile</Link>
              </>
            ) : (
              <Link to="/login">Back to sign in</Link>
            )}
          </p>
        </div>
      </main>
      <AuthPreview />
    </div>
  );
}
