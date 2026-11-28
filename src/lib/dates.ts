export function dateKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
export function offsetDate(offset: number) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return dateKey(d);
}
export function parseDate(value: string) {
  return new Date(value + "T12:00:00");
}
export function displayDate(value: string) {
  return parseDate(value).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}
export function dueLabel(value: string) {
  if (value === dateKey()) return "Today";
  if (value === offsetDate(1)) return "Tomorrow";
  return displayDate(value);
}
export function monday(offset = 0) {
  const d = new Date();
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7) + offset * 7);
  return d;
}
export function isOverdue(task: { due: string; status: string }) {
  return task.status !== "Completed" && task.due < dateKey();
}
