import { useEffect, useRef } from "react";

export function useLiveUpdates(
  load: () => void | Promise<void>,
  active = true,
  interval = 6000,
) {
  const latest = useRef(load);
  latest.current = load;
  useEffect(() => {
    if (!active) return;
    let busy = false;
    async function check() {
      if (busy || document.hidden || !navigator.onLine) return;
      busy = true;
      try {
        await latest.current();
      } finally {
        busy = false;
      }
    }
    const tick = () => void check();
    const timer = window.setInterval(tick, interval);
    document.addEventListener("visibilitychange", tick);
    window.addEventListener("online", tick);
    window.addEventListener("focus", tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
      window.removeEventListener("online", tick);
      window.removeEventListener("focus", tick);
    };
  }, [active, interval]);
}
