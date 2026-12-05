import type { Species } from "./lib/petPocket";
export type Status = "Pending" | "In Progress" | "Completed";
export type Role = "Owner" | "Moderator" | "Member";
export interface Task {
  id: string;
  title: string;
  description: string;
  subject: string;
  due: string;
  priority: "High" | "Medium" | "Low";
  hours: number;
  status: Status;
  classId?: string;
  type: string;
  postedBy?: string;
  subtasks: { id: string; title: string; done: boolean }[];
  completedAt?: string;
}
export interface ClassRoom {
  id: string;
  name: string;
  code: string;
  instructor: string;
  members: number;
  role: Role;
  invite: string;
  color: string;
  description: string;
}
export interface Note {
  id: string;
  title: string;
  body: string;
  subject: string;
  tags: string;
  link: string;
  author: string;
  date: string;
  classId?: string;
}
export interface Announcement {
  id: string;
  title: string;
  body: string;
  author: string;
  date: string;
  pinned: boolean;
  classId: string;
}
export interface StudySession {
  id: string;
  title: string;
  subject: string;
  date: string;
  time: string;
  hours: number;
  taskId: string;
}
export interface Notice {
  id: string;
  title: string;
  body: string;
  kind: string;
  read: boolean;
  to: string;
}
export interface Member {
  id: string;
  name: string;
  role: Role;
  completed: number;
  points: number;
  onTime: number;
  classId: string;
}
export interface Profile {
  name: string;
  email: string;
  university: string;
  course: string;
  year: string;
  avatar: string;
}
export interface BudgetEntry {
  id: string;
  kind: "income" | "expense";
  label: string;
  category?: string;
  amountInCentavos: number;
  date: string;
}

export interface AppData {
  budgetEntries?: BudgetEntry[];
  budgetLimits?: Record<string, number>;
  companion?: { name: string; character: "owl" | Species };
  quizResults?: {
    id: string;
    subject: string;
    correct: number;
    total: number;
    date: string;
  }[];
  tasks: Task[];
  classes: ClassRoom[];
  notes: Note[];
  announcements: Announcement[];
  sessions: StudySession[];
  notifications: Notice[];
  members: Member[];
  profile: Profile;
  settings: {
    deadlines: boolean;
    announcements: boolean;
    reminders: boolean;
    leaderboard: boolean;
    progress: boolean;
    dailyHours: number;
  };
  signedIn: boolean;
}
