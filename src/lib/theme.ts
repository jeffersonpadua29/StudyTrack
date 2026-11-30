export type ThemePreference = "system" | "light" | "dark";

const key = "studytrack.appearance";
const system = typeof window === "undefined" ? undefined : window.matchMedia("(prefers-color-scheme: dark)");

export function readTheme(): ThemePreference {
  try {
    const value = localStorage.getItem(key);
    if (value === "light" || value === "dark") return value;
  } catch {
    // The system theme still works when browser storage is unavailable.
  }
  return "system";
}

let preference = readTheme();

function applyTheme() {
  if (!system) return;
  document.documentElement.dataset.theme =
    preference === "system" ? (system.matches ? "dark" : "light") : preference;
}

export function setTheme(value: ThemePreference) {
  preference = value;
  applyTheme();
  try {
    localStorage.setItem(key, value);
  } catch {
    // Apply the selection for the current session.
  }
}

applyTheme();
system?.addEventListener("change", applyTheme);
