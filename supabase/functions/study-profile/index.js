import {
  databaseAdmin,
  firebaseStudent,
  headers,
  reply,
} from "../_shared/firebase.js";

const bucketName = "studytrack-avatars";
const limit = 5 * 1024 * 1024;
async function avatarPath(student) {
  const input = new TextEncoder().encode(
    JSON.stringify([student.projectId, student.id]),
  );
  const hash = await crypto.subtle.digest("SHA-256", input);
  return (
    [...new Uint8Array(hash)]
      .map((byte) => byte.toString(16).padStart(2, "0"))
      .join("") + "/avatar"
  );
}
const validImage = (bytes, type) => {
  if (type === "image/jpeg")
    return bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  if (type === "image/png")
    return [137, 80, 78, 71, 13, 10, 26, 10].every(
      (byte, index) => bytes[index] === byte,
    );
  return (
    type === "image/webp" &&
    String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
    String.fromCharCode(...bytes.slice(8, 12)) === "WEBP"
  );
};

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response(null, { headers });
  if (request.method !== "POST") return reply({ error: "Use POST." }, 405);
  const student = await firebaseStudent(request);
  if (!student) return reply({ error: "Sign in to edit your profile." }, 401);
  try {
    const db = databaseAdmin();
    if (
      request.headers.get("content-type")?.startsWith("multipart/form-data")
    ) {
      if (Number(request.headers.get("content-length")) > limit + 16384)
        return reply({ error: "Choose an image of 5 MB or smaller." }, 413);
      const file = (await request.formData()).get("avatar");
      if (
        !(file instanceof File) ||
        file.size > limit ||
        !validImage(
          new Uint8Array(await file.slice(0, 12).arrayBuffer()),
          file.type,
        )
      ) {
        return reply(
          { error: "Choose a JPG, PNG, or WebP image of 5 MB or smaller." },
          400,
        );
      }
      const path = await avatarPath(student);
      const bucket = db.storage.from(bucketName);
      const { error } = await bucket.upload(path, file, {
        upsert: true,
        contentType: file.type,
        cacheControl: "60",
      });
      if (error) throw error;
      return reply({
        url:
          bucket.getPublicUrl(path).data.publicUrl +
          "?v=" +
          crypto.randomUUID(),
      });
    }
    const body = await request.json();
    if (body?.action === "removeAvatar") {
      const { error } = await db.storage
        .from(bucketName)
        .remove([await avatarPath(student)]);
      if (error) throw error;
      return reply({ ok: true });
    }
    if (
      body?.action === "suggest" &&
      ["university", "course"].includes(body.kind) &&
      typeof body.query === "string"
    ) {
      const query = body.query
        .slice(0, 100)
        .normalize("NFC")
        .replace(/[^\p{L}\p{N} -]/gu, " ")
        .replace(/\s+/g, " ")
        .trim();
      if (query.length < 2) return reply({ matches: [] });
      const { data, error } = await db
        .from("studytrack_catalog")
        .select("label")
        .eq("kind", body.kind)
        .eq("approved", true)
        .or(`label.ilike.%${query}%,aliases.ilike.%${query}%`)
        .order("label")
        .limit(8);
      if (error) throw error;
      return reply({ matches: data.map((item) => item.label) });
    }
    if (body?.action === "saveCatalog") {
      const entries = ["university", "course"].flatMap((kind) => {
        const label =
          typeof body[kind] === "string"
            ? body[kind].trim().replace(/\s+/g, " ")
            : "";
        return label && label.length <= 160 ? [{ kind, label }] : [];
      });
      if (entries.length) {
        const { error } = await db.from("studytrack_catalog").upsert(entries, {
          onConflict: "kind,normalized",
          ignoreDuplicates: true,
        });
        if (error) throw error;
      }
      return reply({ ok: true });
    }
    return reply({ error: "Invalid profile request." }, 400);
  } catch {
    return reply(
      {
        error:
          "The profile service could not complete your request. Please try again.",
      },
      503,
    );
  }
});
