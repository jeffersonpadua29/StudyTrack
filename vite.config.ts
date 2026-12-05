import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { createAccountApi } from "./api/account.js";

export default defineConfig(({ mode }) => {
  const accountApi = createAccountApi(
    loadEnv(mode, process.cwd(), "VITE_SUPABASE_"),
  );
  const localCompanionProxy = {
    "^/api/local-companion$": {
      target: "http://127.0.0.1:11434",
      changeOrigin: true,
      rewrite: () => "/api/chat",
    },
  };
  return {
    server: { proxy: localCompanionProxy },
    preview: { proxy: localCompanionProxy },
    plugins: [
      react(),
      tailwindcss(),
      {
        name: "studytrack-local-companion",
        configureServer(server) {
          server.middlewares.use(requireLocalCompanionRequest);
        },
        configurePreviewServer(server) {
          server.middlewares.use(requireLocalCompanionRequest);
        },
      },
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

function requireLocalCompanionRequest(
  request: import("node:http").IncomingMessage,
  response: import("node:http").ServerResponse,
  next: () => void,
) {
  if (request.url !== "/api/local-companion") return next();
  const host = request.headers.host ?? "";
  const localHost = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i;
  if (
    request.method === "POST" &&
    localHost.test(host) &&
    request.headers.origin === `http://${host}` &&
    request.headers["content-type"] === "application/json"
  ) {
    return next();
  }
  response.writeHead(403).end();
}
