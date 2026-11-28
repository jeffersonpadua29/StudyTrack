import { useEffect, useState } from "react";
import { dateKey, offsetDate } from "../lib/dates";
import { useLiveUpdates } from "../lib/liveUpdates";
import { classAction, type SharedWork } from "../services/classes";
import type { Notice } from "../types";
import { useApp } from "./AppContext";

const prefix = "activity:";

export function useNotifications() {
  const { data, online } = useApp();
  const [activity, setActivity] = useState<{
    work: SharedWork[];
    notices: Notice[];
  }>({ work: [], notices: [] });
  const [activityError, setActivityError] = useState(false);
  async function load() {
    const [work, notices] = await Promise.allSettled([
      classAction<SharedWork[]>("myWork"),
      classAction<Notice[]>("inbox"),
    ]);
    setActivity((previous) => ({
      work: work.status === "fulfilled" ? work.value : previous.work,
      notices:
        notices.status === "fulfilled" ? notices.value : previous.notices,
    }));
    setActivityError(
      work.status === "rejected" || notices.status === "rejected",
    );
  }
  useEffect(() => {
    if (online) void load();
  }, [online]);
  useLiveUpdates(load, online);

  const today = dateKey();
  const soon = offsetDate(3);
  const tasks = [
    ...data.tasks.map((task) => ({ ...task, to: "/tasks", scope: "personal" })),
    ...activity.work.map((task) => ({
      ...task,
      to: `/classes/${task.classId}/shared-tasks`,
      scope: "class",
    })),
  ];
  const deadlines: Notice[] = tasks
    .filter(
      (task) => task.status !== "Completed" && task.due && task.due <= soon,
    )
    .map((task) => {
      const overdue = task.due < today;
      return {
        id: `${prefix}${task.scope}:${task.id}:${task.due}:${overdue ? "overdue" : "due"}`,
        kind: overdue ? "Overdue" : "Deadline",
        title: task.title,
        body: `Due ${task.due === today ? "today" : task.due}`,
        to: task.to,
        read: false,
      };
    });
  const saved = new Map(
    data.notifications.map((notice) => [notice.id, notice]),
  );
  return {
    activityError,
    items: [...activity.notices, ...deadlines]
      .map((notice) => ({
        ...notice,
        read: saved.get(notice.id)?.read ?? false,
      }))
      .concat(
        data.notifications.filter((notice) => !notice.id.startsWith(prefix)),
      ),
  };
}
