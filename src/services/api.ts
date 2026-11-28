import axios from "axios";
// Future Express API. The demo repository below is the active data source.
// Attach real authentication and server-side role checks when integrating MySQL.
export const api = axios.create({
  baseURL: "/api",
  timeout: 10000,
  headers: { "Content-Type": "application/json" },
});
export const studyApi = {
  getProfile: () => api.get("/user/profile"),
  getTasks: () => api.get("/tasks"),
  getClasses: () => api.get("/classes"),
  getClass: (id: string) => api.get(`/classes/${encodeURIComponent(id)}`),
};
