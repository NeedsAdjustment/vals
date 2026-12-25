/**
 * Dribbble API proxy — ported from Val Town (spren/DribbbleShotsGrabber) to Tissue Cloud.
 * Binding (vault): DRIBBBLE_TOKEN — a Dribbble OAuth access token.
 */

const SHOTS_URL = "https://api.dribbble.com/v2/user/shots";

const headers = { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" };

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, {
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET, OPTIONS",
          "Access-Control-Allow-Headers": "*",
        },
      });
    }

    try {
      const token = env.DRIBBBLE_TOKEN;
      if (!token) throw new Error("DRIBBBLE_TOKEN secret not set");

      const res = await fetch(`${SHOTS_URL}?per_page=100`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const shots = await res.json();
      const shots_count = Array.isArray(shots) ? shots.length : 0;

      return new Response(JSON.stringify({ shots_count }), { headers });
    } catch (err) {
      return new Response(JSON.stringify({ error: String(err) }), {
        status: 500,
        headers,
      });
    }
  },
};
