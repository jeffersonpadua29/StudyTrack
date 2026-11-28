import type { AppData } from "../types";
import { createSeed } from "../data/seed";
const KEY = "studytrack.demo.v1";
export function loadDemo(): { data: AppData; error: string } {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { data: createSeed(), error: "" };
    const data = JSON.parse(raw);
    if (
      !Array.isArray(data.tasks) ||
      !Array.isArray(data.classes) ||
      !Array.isArray(data.notes) ||
      !Array.isArray(data.notifications) ||
      !Array.isArray(data.sessions) ||
      !Array.isArray(data.members) ||
      !Array.isArray(data.announcements) ||
      !data.profile ||
      !data.settings
    )
      throw new Error("Invalid data");
    return { data, error: "" };
  } catch {
    return {
      data: createSeed(),
      error: "Saved demo data could not be loaded. A fresh demo is shown.",
    };
  }
}
export function saveDemo(data: AppData) {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}
