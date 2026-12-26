/**
 * Spotify now-playing — ported from Val Town (spren/NowPlayingGrabber) to Tissue Cloud.
 * Bindings (vault): spotify_client_id, spotify_secret, spotify_refresh.
 */

const NOW_PLAYING_ENDPOINT = "https://api.spotify.com/v1/me/player/currently-playing";
const TOKEN_ENDPOINT = "https://accounts.spotify.com/api/token";

async function getAccessToken(env) {
  const basic = btoa(`${env.spotify_client_id}:${env.spotify_secret}`);

  const response = await fetch(TOKEN_ENDPOINT, {
    method: "POST",
    headers: {
      Authorization: `Basic ${basic}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: env.spotify_refresh ?? "",
    }).toString(),
  });

  return response.json();
}

async function getNowPlaying(env) {
  try {
    const { access_token } = await getAccessToken(env);

    const response = await fetch(NOW_PLAYING_ENDPOINT, {
      headers: {
        Authorization: `Bearer ${access_token}`,
      },
    });

    if (response.status > 400) {
      const shortenedName = "Error (Forbidden)";
      const image = "/assets/spotify.svg";
      return { shortenedName, image };
    } else if (response.status === 204) {
      const shortenedName = "Currently Not Playing";
      const image = "/assets/spotify.svg";
      return { shortenedName, image };
    }

    const song = await response.json();
    const image = song.item.album.images[0].url;
    const artistNames = song.item.artists.map((a) => a.name);
    const link = song.item.external_urls.spotify;
    const name = song.item.name;
    const shortenedName = (name.length > 30 ? name.replace(/\[[^\]]*\]/g, "").trim() : name).length > 30
      ? name.replace(/\[[^\]]*\]|\([^)]*\)/g, "").trim()
      : name;
    const formattedArtist = artistNames.reduce((acc, name) =>
      acc.length + name.length + (acc ? 2 : 0) > 30 ? acc : acc + (acc ? ", " : "") + name, "")
      + (artistNames.join(", ").length > 30 ? "..." : "");
    const artistLink = song.item.album.artists[0].external_urls.spotify;

    return {
      shortenedName,
      link,
      formattedArtist,
      artistLink,
      image,
    };
  } catch (error) {
    const shortenedName = "Error";
    const image = "/assets/spotify.svg";
    return { shortenedName, image };
  }
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
          "Access-Control-Allow-Headers": "*",
        },
      });
    }
    return Response.json(await getNowPlaying(env), {
      headers: { "Access-Control-Allow-Origin": "*" },
    });
  },
};
