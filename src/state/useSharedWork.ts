import { useEffect, useState } from "react";
import { classAction, type SharedWork } from "../services/classes";
import { useLiveUpdates } from "../lib/liveUpdates";

export function useSharedWork(online: boolean) {
  const [work, setWork] = useState<SharedWork[]>([]);
  async function load(active = () => true) {
    try {
      const latest = await classAction<SharedWork[]>("myWork");
      if (active())
        setWork((previous) =>
          JSON.stringify(previous) === JSON.stringify(latest)
            ? previous
            : latest,
        );
    } catch {
      /* Personal tasks stay available if the class service is offline. */
    }
  }
  useEffect(() => {
    if (!online) return;
    let active = true;
    void load(() => active);
    return () => {
      active = false;
    };
  }, [online]);
  useLiveUpdates(load, online);
  return work;
}
