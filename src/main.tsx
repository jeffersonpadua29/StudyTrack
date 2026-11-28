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
import ErrorBoundary from "./components/ErrorBoundary";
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
