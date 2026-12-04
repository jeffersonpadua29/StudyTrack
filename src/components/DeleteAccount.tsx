import {
  deleteUser,
  EmailAuthProvider,
  GoogleAuthProvider,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  type User,
} from "@firebase/auth";
import { useState, type FormEvent } from "react";
import { AccountFunctionError, invokeAccountFunction } from "../services/cloud";
import { hasPassword } from "../services/firebase";
import { Field, Modal } from "./ui";

export default function DeleteAccount({
  user,
  pending = false,
}: {
  user: User;
  pending?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const passwordAccount = Boolean(user.email && hasPassword(user));

  async function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const values = new FormData(event.currentTarget);
    if (values.get("confirmation") !== "DELETE") {
      setError("Type DELETE exactly to confirm.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      if (passwordAccount && user.email) {
        await reauthenticateWithCredential(
          user,
          EmailAuthProvider.credential(
            user.email,
            String(values.get("password") ?? ""),
          ),
        );
      } else {
        const provider = new GoogleAuthProvider();
        provider.setCustomParameters({ prompt: "select_account" });
        await reauthenticateWithPopup(user, provider);
      }
      await user.getIdToken(true);
      await invokeAccountFunction(
        "student-workspace",
        { action: "deleteAccount" },
        user.uid,
      );
      await deleteUser(user);
    } catch (failure) {
      setError(
        failure instanceof AccountFunctionError
          ? failure.message
          : "Account deletion couldn't finish. Confirm your sign-in and try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        className="btn danger"
        onClick={() => {
          setError("");
          setOpen(true);
        }}
      >
        {pending ? "Finish deleting account" : "Delete account"}
      </button>
      {open && (
        <Modal
          title="Permanently delete your account?"
          onClose={() => {
            if (!busy) setOpen(false);
          }}
        >
          <form className="form" onSubmit={confirm} aria-busy={busy}>
            <p>
              This removes your workspace, profile photo, class memberships,
              shared posts, and classes you already archived. Archive any active
              classes you own before continuing.
            </p>
            {passwordAccount && (
              <Field label="Current password">
                <input
                  type="password"
                  name="password"
                  autoComplete="current-password"
                  required
                  disabled={busy}
                />
              </Field>
            )}
            <Field label="Type DELETE to confirm">
              <input
                name="confirmation"
                autoComplete="off"
                pattern="DELETE"
                required
                disabled={busy}
              />
            </Field>
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <div className="modal-actions">
              <button
                type="button"
                className="btn"
                disabled={busy}
                onClick={() => setOpen(false)}
              >
                Cancel
              </button>
              <button type="submit" className="btn danger" disabled={busy}>
                {busy ? "Deleting account…" : "Confirm account deletion"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
