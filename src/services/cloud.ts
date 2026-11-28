import { createClient } from "@supabase/supabase-js";
import { firebaseAuth } from "./firebase";
import { createSeed } from "../data/seed";
import type { AppData } from "../types";

const url = import.meta.env?.VITE_SUPABASE_URL;
const key = import.meta.env?.VITE_SUPABASE_PUBLISHABLE_KEY;
export const cloud =
  url && key
    ? createClient(url, key, {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false,
        },
      })
    : null;

export class AccountFunctionError extends Error {
  constructor(
    message: string,
    public readonly status?: number,
  ) {
    super(message);
  }
}

export async function invokeAccountFunction<T>(
  name: string,
  body?: object,
  userId?: string,
): Promise<T> {
  if (!cloud) throw new Error("The online database is not configured.");
  const user = firebaseAuth?.currentUser;
  if (!user || (userId && userId !== user.uid))
    throw new Error("Sign in to your StudyTrack account again.");
  const token = await user.getIdToken();
  const { data, error } = await cloud.functions.invoke<T>(name, {
    headers: { Authorization: `Bearer ${token}` },
    ...(body ? { body } : { method: "GET" }),
  });
  if (error) {
    const response = "context" in error ? error.context : undefined;
    const detail =
      response instanceof Response
        ? await response.json().catch(() => null)
        : null;
    throw new AccountFunctionError(
      detail?.error ||
        "The online service could not be reached. Please try again.",
      response instanceof Response ? response.status : undefined,
    );
  }
  if (!data) throw new Error("The online service returned an empty response.");
  return data;
}

export async function loadWorkspace(userId: string) {
  type Workspace = { data: AppData; revision: string };
  const result = await invokeAccountFunction<{ workspace: Workspace | null }>(
    "student-workspace",
    undefined,
    userId,
  );
  if (result.workspace) return result.workspace;
  const user = firebaseAuth?.currentUser;
  const seed = createSeed();
  const data: AppData = {
    ...seed,
    tasks: [],
    classes: [],
    notes: [],
    sessions: [],
    members: [],
    notifications: [],
    announcements: [],
    profile: {
      name: user?.displayName || "Student",
      email: user?.email || "",
      university: "",
      course: "",
      year: "",
      avatar: "",
    },
    signedIn: true,
  };
  const created = await invokeAccountFunction<{ workspace: Workspace }>(
    "student-workspace",
    { data },
    userId,
  );
  return created.workspace;
}

export async function saveWorkspace(
  userId: string,
  data: AppData,
  revision: string,
) {
  const result = await invokeAccountFunction<{
    workspace: { revision: string };
  }>("student-workspace", { data, revision }, userId);
  return result.workspace.revision;
}
