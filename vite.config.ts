import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { createAccountApi } from "./api/account.js";

export default defineConfig(({ mode }) => {
  const accountApi = createAccountApi(
    loadEnv(mode, process.cwd(), "VITE_SUPABASE_"),
  );
  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: "studytrack-account-api",
        configureServer(server) {
          server.middlewares.use(accountApi);
        },
        configurePreviewServer(server) {
          server.middlewares.use(accountApi);
        },
      },
    ],
  };
});
