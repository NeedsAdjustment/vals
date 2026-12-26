# cells

Tissue Cloud Cells. Each folder is one Cell: `cell.js` (the handler) and `ribo.toml` (its name, bindings and settings). Deploy a folder with `ribo deploy` from inside it (or redeploy from the Tissue dashboard).

## Cells

| Cell | URL |
| --- | --- |
| `immich-grabber` | https://immich-grabber.crawl-ae.tissue.dev |
| `dribbble-shots-grabber` | https://dribbble-shots-grabber.crawl-ae.tissue.dev |
| `last-played-store` | https://last-played-store.crawl-ae.tissue.dev |
| `esv-verse-grabber` | https://esv-verse-grabber.crawl-ae.tissue.dev |
| `now-playing-grabber` | https://now-playing-grabber.crawl-ae.tissue.dev |

All Cells allow cross-origin `GET`s (`Access-Control-Allow-Origin: *`).

### `immich-grabber`
Immich album proxy. Routes: `GET /` (album metadata + asset list JSON), `GET /thumb/:id`, `GET /preview/:id`, `GET /img/:id`.
Vault bindings: `IMMICH_API_KEY`, `IMMICH_SERVER_URL`, `IMMICH_ALBUM_ID`.

### `dribbble-shots-grabber`
Dribbble shots-count proxy: `GET /` → `{ shots_count }`.
Vault binding: `DRIBBBLE_TOKEN`.

### `last-played-store`
Returns the currently playing Spotify track, or the last one it saw playing: `GET /` → the track JSON, or `{ shortenedName: null, image: null }`.
It calls `now-playing-grabber` through the `NOW_PLAYING_URL` text binding and keeps the last playing track in the `last-played-store` g7 bucket (binding `BUCKET`, key `last-played.json`). Results whose `shortenedName` starts with `Error` are not treated as playing.

### `esv-verse-grabber`
Random ESV verse: `GET /` → `{ reference, text }`.
Vault binding: `ESV_API_TOKEN`.

### `now-playing-grabber`
Spotify now-playing: `GET /` → `{ shortenedName, link, formattedArtist, artistLink, image }`, or the not-playing / error shapes.
Vault bindings: `spotify_client_id`, `spotify_secret`, `spotify_refresh`.

## Vault secrets

Only the key names are in `ribo.toml`; the values live in Tissue's vault (encrypted, per Cell). Set them before deploying — a vault binding deployed without a value gets a placeholder. After setting or rotating a value, redeploy the Cell so it loads the new value.

| Cell | Vault keys |
| --- | --- |
| `immich-grabber` | `IMMICH_API_KEY`, `IMMICH_SERVER_URL`, `IMMICH_ALBUM_ID` |
| `dribbble-shots-grabber` | `DRIBBBLE_TOKEN` |
| `esv-verse-grabber` | `ESV_API_TOKEN` |
| `now-playing-grabber` | `spotify_client_id`, `spotify_secret`, `spotify_refresh` |

```bash
ribo vault set immich-grabber IMMICH_API_KEY
ribo vault set immich-grabber IMMICH_SERVER_URL
ribo vault set immich-grabber IMMICH_ALBUM_ID
ribo vault set dribbble-shots-grabber DRIBBBLE_TOKEN
ribo vault set esv-verse-grabber ESV_API_TOKEN
ribo vault set now-playing-grabber spotify_client_id
ribo vault set now-playing-grabber spotify_secret
ribo vault set now-playing-grabber spotify_refresh
```
