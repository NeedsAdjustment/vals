/**
 * Immich Snaps Proxy — ported from Val Town (spren/ImmichGrabber) to Tissue Cloud.
 *
 * Bindings (vault, set in Tissue):
 *   IMMICH_API_KEY    – Your Immich API key
 *   IMMICH_SERVER_URL – e.g. "https://immich.example.com"
 *   IMMICH_ALBUM_ID   – The album UUID to serve
 *
 * Routes:
 *   GET /             → JSON with album metadata + asset list
 *   GET /thumb/:id    → Asset thumbnail image (small, fast)
 *   GET /preview/:id  → Asset preview image (high quality, resized)
 *   GET /img/:id      → Original full-resolution image
 */

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
  "Access-Control-Allow-Headers": "*",
};

const JSON_HEADERS = { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" };

async function immich(env, path) {
  const reqUrl = `${env.IMMICH_SERVER_URL ?? ""}/api${path}`;
  const res = await fetch(reqUrl, {
    headers: { "x-api-key": env.IMMICH_API_KEY ?? "", Accept: "application/json" },
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Immich ${res.status} — ${reqUrl} — ${body.slice(0, 200)}`);
  }
  return res.json();
}

async function immichPost(env, path, body) {
  const reqUrl = `${env.IMMICH_SERVER_URL ?? ""}/api${path}`;
  const res = await fetch(reqUrl, {
    method: "POST",
    headers: {
      "x-api-key": env.IMMICH_API_KEY ?? "",
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const bodyText = await res.text().catch(() => "");
    throw new Error(`Immich ${res.status} — ${reqUrl} — ${bodyText.slice(0, 200)}`);
  }
  return res.json();
}

async function proxyImage(env, assetId, type) {
  const server = env.IMMICH_SERVER_URL ?? "";
  let url;
  if (type === "thumbnail") {
    url = `${server}/api/assets/${assetId}/thumbnail?size=thumbnail`;
  } else if (type === "preview") {
    url = `${server}/api/assets/${assetId}/thumbnail?size=preview`;
  } else {
    url = `${server}/api/assets/${assetId}/original`;
  }

  const res = await fetch(url, { headers: { "x-api-key": env.IMMICH_API_KEY ?? "" } });
  if (!res.ok) return new Response("Not Found", { status: 404 });

  return new Response(res.body, {
    headers: {
      "Content-Type": res.headers.get("Content-Type") ?? "image/webp",
      "Cache-Control": "public, max-age=86400",
      "Access-Control-Allow-Origin": "*",
    },
  });
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);
    const path = url.pathname.replace(/\/$/, "") || "/";

    // ---- Album data ----
    if (path === "/") {
      try {
        const albumId = url.searchParams.get("albumId") ?? (env.IMMICH_ALBUM_ID ?? "");
        if (!albumId) {
          // No album ID configured — list all albums instead
          const albums = await immich(env, "/albums");
          return new Response(
            JSON.stringify({
              message: "No album ID configured. Set IMMICH_ALBUM_ID or pass ?albumId=<uuid>",
              albums: albums.map((a) => ({
                id: a.id,
                albumName: a.albumName,
                assetCount: a.assetCount,
              })),
            }),
            { headers: JSON_HEADERS },
          );
        }

        // Immich v3: album detail no longer includes the assets array.
        // Fetch album metadata + search for assets in parallel.
        const [albumData, searchResult] = await Promise.all([
          immich(env, `/albums/${albumId}`),
          immichPost(env, "/search/metadata", {
            albumIds: [albumId],
            withExif: true,
            size: 1000,
          }),
        ]);

        // Search response is { albums: {...}, assets: { total, count, items, ... } }
        const items = searchResult?.assets?.items ?? [];

        return new Response(
          JSON.stringify({
            albumName: albumData.albumName,
            assetCount: items.length,
            assets: items.map((a) => {
              const exif = a.exifInfo ?? {};
              // In v3, the top-level width/height are ALREADY corrected for
              // EXIF orientation by the server (see migration
              // 1768336661963-AddAssetWidthHeight). Use them directly.
              let w = a.width ?? undefined;
              let h = a.height ?? undefined;
              // Fall back to raw EXIF dimensions only if top-level is missing
              if (w == null || h == null) {
                w = exif.exifImageWidth;
                h = exif.exifImageHeight;
                const orientation = parseInt(String(exif.orientation ?? "1"), 10);
                // EXIF orientation 5–8 involve 90° rotation; swap dimensions
                if (orientation >= 5 && orientation <= 8) {
                  [w, h] = [h, w];
                }
              }
              return {
                id: a.id,
                originalFileName: a.originalFileName,
                width: w,
                height: h,
                type: a.type,
              };
            }),
          }),
          { headers: JSON_HEADERS },
        );
      } catch (err) {
        return new Response(JSON.stringify({ error: String(err) }), {
          status: 500,
          headers: JSON_HEADERS,
        });
      }
    }

    // ---- Image proxies ----
    const thumbMatch = path.match(/^\/thumb\/(.+)$/);
    if (thumbMatch) return proxyImage(env, thumbMatch[1], "thumbnail");

    const previewMatch = path.match(/^\/preview\/(.+)$/);
    if (previewMatch) return proxyImage(env, previewMatch[1], "preview");

    const imgMatch = path.match(/^\/img\/(.+)$/);
    if (imgMatch) return proxyImage(env, imgMatch[1], "original");

    // ---- 404 ----
    return new Response(JSON.stringify({ error: "Not found" }), {
      status: 404,
      headers: JSON_HEADERS,
    });
  },
};
