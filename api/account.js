import express from "express";

const accountFunctions = new Set([
  "student-workspace",
  "study-classes",
  "study-music",
  "study-profile",
  "study-tutor",
]);

export function createAccountApi(env) {
  const app = express();
  app.disable("x-powered-by");

  app.all("/api/account", (req, res, next) => {
    res.set("Cache-Control", "no-store");

    if (!["GET", "POST"].includes(req.method)) {
      return res
        .set("Allow", "GET, POST")
        .status(405)
        .json({ error: "Method not allowed." });
    }
    if (!accountFunctions.has(req.query.service)) {
      return res.status(404).json({ error: "Unknown StudyTrack service." });
    }
    if (!/^Bearer \S+$/i.test(req.get("Authorization") ?? "")) {
      return res
        .status(401)
        .json({ error: "Sign in to your StudyTrack account again." });
    }
    next();
  });

  app.all("/api/account", express.json({ limit: "4mb" }), async (req, res) => {
    const { VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key } = env;
    if (!url || !key) {
      return res
        .status(503)
        .json({ error: "The online database is not configured." });
    }
    if (req.method === "POST" && (!req.body || Array.isArray(req.body))) {
      return res.status(400).json({ error: "A JSON object is required." });
    }

    try {
      const upstream = await fetch(
        new URL(`/functions/v1/${req.query.service}`, url),
        {
          method: req.method,
          headers: {
            Authorization: req.get("Authorization"),
            apikey: key,
            ...(req.method === "POST"
              ? { "Content-Type": "application/json" }
              : {}),
          },
          body: req.method === "POST" ? JSON.stringify(req.body) : undefined,
          redirect: "error",
          signal: AbortSignal.timeout(55_000),
        },
      );
      const payload = await upstream.text();
      return res.status(upstream.status).type("application/json").send(payload);
    } catch (error) {
      const status = error.name === "TimeoutError" ? 504 : 502;
      return res
        .status(status)
        .json({
          error: "The online service could not be reached. Please try again.",
        });
    }
  });

  app.use((error, _req, res, _next) => {
    if (error.status === 413) {
      return res.status(413).json({ error: "The request is too large." });
    }
    if (error.status === 400) {
      return res
        .status(400)
        .json({ error: "The request contains invalid JSON." });
    }
    return res
      .status(500)
      .json({ error: "The online service could not process the request." });
  });

  return app;
}

export default createAccountApi(process.env);
