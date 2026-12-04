import { importPKCS8, SignJWT } from "npm:jose@6";
import {
  databaseAdmin,
  firebaseAccount,
  headers,
  reply,
} from "../_shared/firebase.js";

const tokenUrl = "https://oauth2.googleapis.com/token";

async function firebaseVerificationCode(account, credentials) {
  const key = await importPKCS8(credentials.private_key, "RS256");
  const assertion = await new SignJWT({
    scope: "https://www.googleapis.com/auth/identitytoolkit",
  })
    .setProtectedHeader({ alg: "RS256", kid: credentials.private_key_id })
    .setIssuer(credentials.client_email)
    .setAudience(tokenUrl)
    .setIssuedAt()
    .setExpirationTime("5m")
    .sign(key);
  const token = await fetch(tokenUrl, {
    method: "POST",
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
    signal: AbortSignal.timeout(8000),
  });
  if (!token.ok) throw new Error("Service account authentication failed");
  const { access_token: accessToken } = await token.json();
  const result = await fetch(
    "https://identitytoolkit.googleapis.com/v1/accounts:sendOobCode",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        requestType: "VERIFY_EMAIL",
        targetProjectId: account.projectId,
        email: account.email,
        returnOobLink: true,
      }),
      signal: AbortSignal.timeout(8000),
    },
  );
  if (!result.ok) throw new Error("Firebase verification action failed");
  const { oobLink } = await result.json();
  const actionCode = new URL(oobLink).searchParams.get("oobCode");
  if (!actionCode) throw new Error("Firebase verification action is missing");
  return actionCode;
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response(null, { headers });
  if (request.method !== "POST") return reply({ error: "Use POST." }, 405);
  const account = await firebaseAccount(request);
  if (!account?.email || account.provider !== "password")
    return reply({ error: "Sign in with your email and password first." }, 401);
  if (account.emailVerified) return reply({ verified: true });

  const apiKey = Deno.env.get("RESEND_API_KEY");
  const from = Deno.env.get("VERIFICATION_EMAIL_FROM");
  const secret = Deno.env.get("EMAIL_VERIFICATION_SECRET");
  const serviceAccount = Deno.env.get("FIREBASE_VERIFICATION_SERVICE_ACCOUNT");
  if (!apiKey || !from || !secret || !serviceAccount)
    return reply(
      { error: "Email code delivery has not been configured yet." },
      503,
    );

  const input = await request.json().catch(() => null);
  const issue = input?.action === "send";
  if (
    !issue &&
    (input?.action !== "verify" ||
      typeof input.code !== "string" ||
      !/^\d{6}$/.test(input.code))
  )
    return reply({ error: "Enter the six-digit code from your email." }, 400);

  try {
    const credentials = JSON.parse(serviceAccount);
    if (credentials.project_id !== account.projectId)
      throw new Error("Verification service account project mismatch");
    let code = input.code;
    if (issue) {
      const random = new Uint32Array(1);
      do crypto.getRandomValues(random);
      while (random[0] >= 4_294_000_000);
      code = String(random[0] % 1_000_000).padStart(6, "0");
    }
    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey(
      "raw",
      encoder.encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"],
    );
    const email = account.email.toLowerCase();
    const signature = await crypto.subtle.sign(
      "HMAC",
      key,
      encoder.encode(
        JSON.stringify([account.projectId, account.id, email, code]),
      ),
    );
    const { data: allowed, error } = await databaseAdmin().rpc(
      "study_email_code",
      {
        account_project: account.projectId,
        account_email: email,
        account_id: account.id,
        supplied_hash: Array.from(new Uint8Array(signature), (byte) =>
          byte.toString(16).padStart(2, "0"),
        ).join(""),
        issue,
      },
    );
    if (error) throw new Error("Verification database request failed");
    if (!allowed)
      return issue
        ? reply(
            {
              error:
                "A code was sent recently or the daily limit was reached. Check your inbox before requesting another.",
            },
            429,
          )
        : reply(
            {
              error:
                "This code is incorrect or expired. Request a new one if needed.",
            },
            400,
          );
    if (!issue)
      return reply({
        actionCode: await firebaseVerificationCode(account, credentials),
      });

    const delivery = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [account.email],
        subject: "Your StudyTrack verification code",
        text: `Your StudyTrack verification code is ${code}. It expires in 10 minutes. If you didn't request this code, you can ignore this email.`,
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!delivery.ok) throw new Error("Verification email delivery failed");
    return reply({ sent: true });
  } catch (error) {
    console.error("Email verification request failed", error.name);
    return reply(
      {
        error:
          "Email verification is temporarily unavailable. Try requesting a new code in a minute.",
      },
      503,
    );
  }
});
