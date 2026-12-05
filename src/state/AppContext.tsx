import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
  type ReactNode,
} from "react";
import type { AppData, Task } from "../types";
import { loadDemo, saveDemo } from "../services/demoRepository";
import { dateKey } from "../lib/dates";
import {
  AccountFunctionError,
  loadWorkspace,
  saveWorkspace,
} from "../services/cloud";
import { mergeWorkspace } from "../lib/mergeWorkspace";
import { signOutAccount } from "../services/firebase";
import { useLiveUpdates } from "../lib/liveUpdates";
interface Context {
  data: AppData;
  update: (fn: (prev: AppData) => AppData) => void;
  toast: (message: string) => void;
  taskEditor: Task | "new" | null;
  editTask: (task: Task | "new" | null) => void;
  taskDetailsId: string | null;
  viewTask: (id: string | null) => void;
  storageError: string;
  online: boolean;
  userId?: string;
  saving: boolean;
  retrySave: () => void;
  signOut: () => Promise<boolean>;
}
const AppContext = createContext<Context>(null!);
export function AppProvider({
  children,
  online,
}: {
  children: ReactNode;
  online?: { data: AppData; userId: string; revision: string };
}) {
  const [initial] = useState(() =>
    online
      ? { data: { ...online.data, signedIn: true }, error: "" }
      : loadDemo(),
  );
  const [data, setData] = useState(initial.data);
  const [storageError, setStorageError] = useState(initial.error);
  const [saved, setSaved] = useState(initial.data);
  const revision = useRef(online?.revision || "");
  const inFlight = useRef(false);
  const workspaceVersion = useRef(0);
  const conflictRetries = useRef(0);
  const reconnectRetry = useRef(false);
  const update = useCallback((fn: (prev: AppData) => AppData) => {
    workspaceVersion.current++;
    setData(fn);
  }, []);
  const userId = online?.userId;
  const saving = Boolean(userId && data !== saved && !storageError);
  const [message, setMessage] = useState("");
  const [taskEditor, editTask] = useState<Task | "new" | null>(null);
  const [taskDetailsId, viewTask] = useState<string | null>(null);
  useLiveUpdates(
    async () => {
      const version = workspaceVersion.current;
      const initialRevision = revision.current;
      try {
        const snapshot = await loadWorkspace(userId!);
        if (
          version !== workspaceVersion.current ||
          inFlight.current ||
          initialRevision !== revision.current ||
          initialRevision === snapshot.revision
        )
          return;
        revision.current = snapshot.revision;
        const next = { ...snapshot.data, signedIn: true };
        setData(next);
        setSaved(next);
      } catch {
        /* Keep the local view available while the connection recovers. */
      }
    },
    !!userId && data === saved,
    6000,
  );
  useEffect(() => {
    if (userId) return;
    if (!saveDemo(data))
      setStorageError(
        "Browser storage is unavailable. Changes will last only until this page is closed.",
      );
  }, [data, userId]);
  useEffect(() => {
    if (!userId || !saving || inFlight.current) return;
    inFlight.current = true;
    async function sync(accountId: string) {
      try {
        revision.current = await saveWorkspace(
          accountId,
          data,
          revision.current,
        );
        conflictRetries.current = 0;
        reconnectRetry.current = false;
        setSaved(data);
      } catch (error) {
        let failure = error;
        if (error instanceof AccountFunctionError && error.status === 409) {
          if (conflictRetries.current < 3) {
            try {
              conflictRetries.current++;
              const snapshot = await loadWorkspace(accountId);
              const latest = { ...snapshot.data, signedIn: true };
              revision.current = snapshot.revision;
              setData((pending) => mergeWorkspace(saved, pending, latest));
              setSaved(latest);
              return;
            } catch (reloadError) {
              failure = reloadError;
            }
          } else {
            failure = new Error(
              "Another device is still saving. Try syncing again in a moment.",
            );
          }
        }
        reconnectRetry.current =
          failure instanceof AccountFunctionError &&
          (failure.status === undefined || failure.status >= 500);
        setStorageError(
          failure instanceof Error
            ? failure.message
            : "Workspace could not sync.",
        );
      } finally {
        inFlight.current = false;
      }
    }
    void sync(userId);
  }, [data, saved, userId, saving]);
  useLiveUpdates(
    () => {
      if (reconnectRetry.current) setStorageError("");
    },
    !!userId && !!storageError && data !== saved,
  );
  useEffect(() => {
    if (!userId || data === saved) return;
    const confirmLeave = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", confirmLeave);
    return () => window.removeEventListener("beforeunload", confirmLeave);
  }, [data, saved, userId]);
  useEffect(() => {
    if (message) {
      const t = setTimeout(() => setMessage(""), 4500);
      return () => clearTimeout(t);
    }
  }, [message]);
  const toast = useCallback((value: string) => setMessage(value), []);
  const retrySave = useCallback(() => {
    conflictRetries.current = 0;
    setStorageError("");
  }, []);
  const signOut = useCallback(async () => {
    if (!userId) {
      setData((prev) => ({ ...prev, signedIn: false }));
      return true;
    }
    if (data !== saved) {
      toast("Wait for your changes to sync before signing out.");
      return false;
    }
    try {
      await signOutAccount();
      return true;
    } catch {
      toast("Sign-out failed. Please try again.");
      return false;
    }
  }, [data, saved, userId, toast]);
  const value = useMemo(
    () => ({
      data,
      update,
      toast,
      taskEditor,
      editTask,
      taskDetailsId,
      viewTask,
      storageError,
      online: Boolean(userId),
      userId,
      saving,
      retrySave,
      signOut,
    }),
    [
      data,
      update,
      toast,
      taskEditor,
      taskDetailsId,
      storageError,
      userId,
      saving,
      retrySave,
      signOut,
    ],
  );
  return (
    <AppContext.Provider value={value}>
      {children}
      <div className={`toast ${message ? "visible" : ""}`} role="status">
        {message}
      </div>
    </AppContext.Provider>
  );
}
export const useApp = () => useContext(AppContext);
export function useTaskActions() {
  const { update, toast } = useApp();
  function setStatus(id: string, status: Task["status"]) {
    update((data) => ({
      ...data,
      tasks: data.tasks.map((task) =>
        task.id === id
          ? {
              ...task,
              status,
              completedAt:
                status === "Completed"
                  ? (task.completedAt ?? dateKey())
                  : undefined,
            }
          : task,
      ),
    }));
    toast(
      status === "Completed"
        ? "Task completed."
        : status === "In Progress"
          ? "Task started."
          : "Task reopened.",
    );
  }
  return {
    setStatus,
    toggle: (task: Task) =>
      setStatus(task.id, task.status === "Completed" ? "Pending" : "Completed"),
  };
}
