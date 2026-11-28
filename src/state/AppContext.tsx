import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
  type ReactNode,
} from "react";
import type { AppData, Task } from "../types";
import { loadDemo, saveDemo } from "../services/demoRepository";
import { dateKey } from "../lib/dates";
interface Context {
  data: AppData;
  update: (fn: (prev: AppData) => AppData) => void;
  toast: (message: string) => void;
  taskEditor: Task | "new" | null;
  editTask: (task: Task | "new" | null) => void;
  storageError: string;
}
const AppContext = createContext<Context>(null!);
export function AppProvider({ children }: { children: ReactNode }) {
  const [initial] = useState(loadDemo);
  const [data, setData] = useState(initial.data);
  const [storageError, setStorageError] = useState(initial.error);
  const [message, setMessage] = useState("");
  const [taskEditor, editTask] = useState<Task | "new" | null>(null);
  useEffect(() => {
    if (!saveDemo(data))
      setStorageError(
        "Browser storage is unavailable. Changes will last only until this page is closed.",
      );
  }, [data]);
  useEffect(() => {
    if (message) {
      const t = setTimeout(() => setMessage(""), 4500);
      return () => clearTimeout(t);
    }
  }, [message]);
  const toast = useCallback((value: string) => setMessage(value), []);
  const value = useMemo(
    () => ({
      data,
      update: setData,
      toast,
      taskEditor,
      editTask,
      storageError,
    }),
    [data, toast, taskEditor, storageError],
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
  return {
    toggle: (task: Task) => {
      const done = task.status !== "Completed";
      update((d) => ({
        ...d,
        tasks: d.tasks.map((t) =>
          t.id === task.id
            ? {
                ...t,
                status: done ? "Completed" : "Pending",
                completedAt: done ? dateKey() : undefined,
              }
            : t,
        ),
      }));
      toast(done ? "Task completed. Nice work!" : "Task reopened.");
    },
  };
}
