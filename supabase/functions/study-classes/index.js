import {
  databaseAdmin,
  firebaseStudent,
  headers,
  reply,
} from "../_shared/firebase.js";

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response(null, { headers });
  if (request.method !== "POST") return reply({ error: "Use POST." }, 405);
  const student = await firebaseStudent(request);
  if (!student) return reply({ error: "Sign in to access classes." }, 401);
  try {
    const raw = await request.text();
    if (raw.length > 12000)
      return reply({ error: "The class request is too long." }, 413);
    let body;
    try {
      body = JSON.parse(raw);
    } catch {
      return reply({ error: "Invalid class request." }, 400);
    }
    if (
      typeof body?.action !== "string" ||
      !body.args ||
      Array.isArray(body.args) ||
      typeof body.args !== "object"
    ) {
      return reply({ error: "Invalid class request." }, 400);
    }
    const { data, error } = await databaseAdmin().rpc("studytrack_classes", {
      p_project: student.projectId,
      p_student: student.id,
      p_action: body.action,
      p_args: body.args,
    });
    if (error?.code === "P0001") return reply({ error: error.message }, 400);
    if (error?.code === "22P02" || error?.code === "22008")
      return reply({ error: "Invalid class details." }, 400);
    if (error) throw error;
    return reply(data);
  } catch {
    return reply(
      { error: "The class service is unavailable. Please try again." },
      503,
    );
  }
});
