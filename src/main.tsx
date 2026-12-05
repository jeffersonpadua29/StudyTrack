import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import "@fontsource/geist/400.css";
import "@fontsource/geist/500.css";
import "@fontsource/geist/600.css";
import "@fontsource/geist/700.css";
import CloudGate from "./state/CloudGate";
import App from "./App";
import "./styles.css";
import "./student.css";
import "./workspace.css";
import "./experience.css";
import "./studytrack-theme.css";
import "./components/CompanionAvatar.css";
import "./lib/theme";
import ErrorBoundary from "./components/ErrorBoundary";

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  void navigator.serviceWorker
    .register(`${import.meta.env.BASE_URL}sw.js`)
    .catch((error: unknown) =>
      console.warn("StudyTrack could not enable offline fallback.", error),
    );
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <BrowserRouter>
        <CloudGate>
          <App />
        </CloudGate>
      </BrowserRouter>
    </ErrorBoundary>
  </React.StrictMode>,
);
