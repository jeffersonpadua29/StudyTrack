import { firebaseStudent, headers, reply } from "../_shared/firebase.js";

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response(null, { headers });
  if (request.method !== "POST") return reply({ error: "Use POST." }, 405);
  if (!(await firebaseStudent(request)))
    return reply({ error: "Sign in to search music." }, 401);
  const key = Deno.env.get("YOUTUBE_API_KEY");
  if (!key) return reply({ error: "In-app music search is unavailable." }, 503);
  const body = await request.json().catch(() => null);
  const query = typeof body?.query === "string" ? body.query.trim() : "";
  if (!query || query.length > 150)
    return reply({ error: "Enter a song title and artist." }, 400);
  try {
    const url = new URL("https://www.googleapis.com/youtube/v3/search");
    url.search = new URLSearchParams({
      key,
      q: query,
      part: "snippet",
      type: "video",
      videoCategoryId: "10",
      videoEmbeddable: "true",
      videoSyndicated: "true",
      maxResults: "3",
    });
    const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!response.ok)
      return reply({ error: "In-app music search is unavailable." }, 502);
    const result = await response.json();
    return reply({
      tracks: (result.items ?? []).map(({ id, snippet }) => ({
        id: id.videoId,
        title: snippet.title,
      })),
    });
  } catch {
    return reply({ error: "In-app music search is unavailable." }, 502);
  }
});
