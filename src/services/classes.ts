import type { Role, Status } from "../types";
import { AccountFunctionError, invokeAccountFunction } from "./cloud";

export type RequestStatus = "pending" | "approved" | "rejected";
export type ClassSummary = {
  id: string;
  name: string;
  description: string;
  role: Role;
  members: number;
  pending: number;
  requirements: number;
  completed: number;
};
export type ClassDirectory = {
  classes: ClassSummary[];
  requests: { id: string; name: string; status: RequestStatus }[];
  archived?: { id: string; name: string }[];
};
export type Requirement = {
  id: string;
  title: string;
  description: string;
  due: string;
  kind: string;
  status: Status;
  priority?: "High" | "Medium" | "Low";
};
export type SharedWork = Requirement & { classId: string; className: string };
export type ClassPost = {
  id: string;
  title: string;
  body: string;
  topic: string;
  link: string;
  kind: "note" | "announcement";
  pinned: boolean;
  date: string;
  author: string;
  canEdit: boolean;
};
export type ClassDetails = {
  id: string;
  name: string;
  description: string;
  role: Role;
  ranked: boolean;
  code: string | null;
  members: {
    id: string;
    name: string;
    role: Role;
    avatar?: string;
    you?: boolean;
  }[];
  requests: { id: string; name: string }[];
  posts?: ClassPost[];
  requirements: Requirement[];
  leaderboard: { id: string; name: string; points: number; you: boolean }[];
};

export async function classAction<T>(
  action: string,
  args: object = {},
): Promise<T> {
  try {
    return await invokeAccountFunction<T>("study-classes", { action, args });
  } catch (error) {
    if (error instanceof AccountFunctionError && error.status === 404) {
      throw new Error(
        "Online classes are waiting for the class service to be deployed.",
      );
    }
    throw error;
  }
}
