/**
 * Last played track — ported from Val Town (spren/LastPlayedStore) to Tissue Cloud.
 *
 * Bindings:
 *   BUCKET          – g7 bucket keeping the last played track (last-played.json)
 *   NOW_PLAYING_URL – text binding: the now-playing Cell's URL
 */

const STORAGE_KEY = "last-played.json";
const DEFAULT_NOW_PLAYING_URL = "https://now-playing-grabber.crawl-ae.tissue.dev/";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

function json(data, status = 200) {
  return Response.json(data, {
    status,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
  });
}

function isPlaying(data) {
  return !!data?.shortenedName && data.shortenedName !== "Currently Not Playing" && !data.shortenedName.startsWith("Error");
}

export default {
  async fetch(request, env) {
    // CORS preflight
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    if (request.method !== "GET") {
      return new Response("Method not allowed", { status: 405, headers: CORS_HEADERS });
    }

    const nowPlayingUrl = env.NOW_PLAYING_URL || DEFAULT_NOW_PLAYING_URL;

    try {
      const res = await fetch(nowPlayingUrl);
      const data = await res.json();

      if (isPlaying(data)) {
        await env.BUCKET.put(STORAGE_KEY, JSON.stringify(data), { contentType: "application/json" }).catch(() => {});
        return json(data);
      }
    } catch {}

    try {
      const storedRes = await env.BUCKET.get(STORAGE_KEY);
      if (storedRes) {
        const stored = await storedRes.json();
        if (stored && isPlaying(stored)) {
          return json({ ...stored, _lastPlayed: true });
        }
      }
    } catch {}

    // Step 3: truly nothing known
    return json({ shortenedName: null, image: null });
  },
};
