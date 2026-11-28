import {
  databaseAdmin,
  firebaseStudent,
  headers,
  reply,
} from "../_shared/firebase.js";

const collections = [
  "tasks",
  "classes",
  "notes",
  "sessions",
  "members",
  "notifications",
  "announcements",
];
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response(null, { headers });
  if (!["GET", "POST"].includes(request.method))
    return reply({ error: "Use GET or POST." }, 405);
  if (!Deno.env.get("FIREBASE_PROJECT_ID"))
    return reply(
      { error: "Firebase is not configured on the database service." },
      503,
    );
  const student = await firebaseStudent(request);
  if (!student)
    return reply({ error: "Sign in to your StudyTrack account again." }, 401);
  try {
    const table = databaseAdmin().from("firebase_student_workspaces");
    const owner = (query) =>
      query.eq("project_id", student.projectId).eq("user_id", student.id);
    const read = () => owner(table.select("data, revision")).maybeSingle();
    if (request.method === "GET") {
      const { data, error } = await read();
      if (error) throw error;
      return reply({ workspace: data });
    }

    const raw = await request.text();
    if (raw.length > 5_000_000)
      return reply(
        { error: "This workspace has reached its storage limit." },
        413,
      );
    let input;
    try {
      input = JSON.parse(raw);
    } catch {
      return reply({ error: "Invalid workspace request." }, 400);
    }
    const { data, revision } = input ?? {};
    if (
      !data ||
      !collections.every((field) => Array.isArray(data[field])) ||
      !data.profile ||
      typeof data.profile.name !== "string" ||
      !data.settings ||
      typeof data.settings.dailyHours !== "number" ||
      (revision !== undefined &&
        (typeof revision !== "string" || !uuid.test(revision)))
    ) {
      return reply({ error: "Invalid workspace data." }, 400);
    }
    if (revision === undefined) {
      const created = await table
        .insert({ project_id: student.projectId, user_id: student.id, data })
        .select("data, revision")
        .single();
      if (created.error?.code === "23505") {
        const existing = await read();
        if (existing.error || !existing.data)
          throw existing.error ?? new Error("Missing workspace");
        return reply({ workspace: existing.data });
      }
      if (created.error) throw created.error;
      return reply({ workspace: created.data }, 201);
    }

    const { data: updated, error } = await owner(
      table.update({ data, revision: crypto.randomUUID() }),
    )
      .eq("revision", revision)
      .select("revision")
      .maybeSingle();
    if (error) throw error;
    if (!updated)
      return reply(
        {
          error:
            "This workspace changed on another device. Reload to get the latest version. Unsaved edits on this device will be lost.",
        },
        409,
      );
    return reply({ workspace: updated });
  } catch (error) {
    if (error?.code === "23514")
      return reply(
        { error: "This workspace has reached its storage limit." },
        413,
      );
    return reply(
      {
        error:
          "The database couldn't save or open your workspace. Please try again.",
      },
      503,
    );
  }
});
