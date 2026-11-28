import { Component, type ErrorInfo, type ReactNode } from "react";

export default class ErrorBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("StudyTrack rendering error", error, info.componentStack);
  }
  render() {
    if (this.state.failed)
      return (
        <main className="error-screen">
          <h1>This workspace couldn’t be displayed.</h1>
          <p>
            Reload the page to try again. Your saved demo data stays in this
            browser.
          </p>
          <button
            className="btn primary"
            onClick={() => window.location.reload()}
          >
            Reload workspace
          </button>
        </main>
      );
    return this.props.children;
  }
}
