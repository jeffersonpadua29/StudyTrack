export type ThemePreference = "system" | "light" | "dark";

const key = "studytrack.appearance";
const system = typeof window === "undefined" ? undefined : window.matchMedia("(prefers-color-scheme: dark)");

export function readTheme(): ThemePreference {
  try {
    const value = localStorage.getItem(key);
    if (value === "light" || value === "dark" || value === "system") return value;
  } catch {
    // Use the default theme when browser storage is unavailable.
  }
  return "light";
}

let preference = readTheme();

function applyTheme() {
  if (!system) return;
  const theme =
    preference === "system" ? (system.matches ? "dark" : "light") : preference;
  document.documentElement.dataset.theme = theme;
  const themeColor = document.querySelector('meta[name="theme-color"]');
  const background = getComputedStyle(document.documentElement)
    .getPropertyValue("--st-background")
    .trim();
  if (background) themeColor?.setAttribute("content", background);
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
