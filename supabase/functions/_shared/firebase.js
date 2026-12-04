import { createRemoteJWKSet, jwtVerify } from "npm:jose@6";
import { createClient } from "npm:@supabase/supabase-js@2";

const keys = createRemoteJWKSet(
  new URL(
    "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com",
  ),
);

export const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, apikey, x-client-info, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Content-Type": "application/json",
};

export const reply = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers });

export function databaseAdmin() {
  return createClient(
    Deno.env.get("SUPABASE_URL"),
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),
    {
      auth: { persistSession: false, autoRefreshToken: false },
    },
  );
}

export async function firebaseStudent(request) {
  const account = await firebaseAccount(request);
  if (!account || (account.provider === "password" && !account.emailVerified))
    return null;
  try {
    if (await isClosedAccount(databaseAdmin(), account)) return null;
    return { id: account.id, projectId: account.projectId };
  } catch {
    return null;
  }
}

export async function isClosedAccount(database, account) {
  const { data, error } = await database
    .from("studytrack_deleted_accounts")
    .select("user_id")
    .eq("project_id", account.projectId)
    .eq("user_id", account.id)
    .maybeSingle();
  if (error) throw error;
  return Boolean(data);
}

export async function avatarPath(student) {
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

export async function firebaseAccount(request) {
  const projectId = Deno.env.get("FIREBASE_PROJECT_ID");
  const token = request.headers
    .get("Authorization")
    ?.match(/^Bearer (\S+)$/i)?.[1];
  if (!projectId || !token) return null;
  try {
    const { payload, protectedHeader } = await jwtVerify(token, keys, {
      algorithms: ["RS256"],
      issuer: `https://securetoken.google.com/${projectId}`,
      audience: projectId,
      requiredClaims: ["sub", "iat", "exp", "auth_time"],
    });
    const now = Math.floor(Date.now() / 1000);
    if (
      !protectedHeader.kid ||
      !payload.sub ||
      payload.sub.length > 128 ||
      typeof payload.iat !== "number" ||
      payload.iat > now + 5 ||
      typeof payload.auth_time !== "number" ||
      payload.auth_time > now + 5
    )
      return null;
    return {
      id: payload.sub,
      projectId,
      email: typeof payload.email === "string" ? payload.email : "",
      emailVerified: payload.email_verified === true,
      authenticatedAt: payload.auth_time,
      provider: payload.firebase?.sign_in_provider,
    };
  } catch {
    return null;
  }
}
