#!/usr/bin/env node
// Upload one finished cut to YouTube with its saved listing + thumbnail.
//
//   node scripts/upload-youtube.mjs --listing out/video-1-velith/listing.horizontal.json \
//        --credentials ~/.config/opencodepers-studio/youtube-token.json [--privacy unlisted] [--dry-run]
//
// The credentials file is a saved OAuth sign-in for a Google account that owns the channel:
//   { "client_id": "...", "client_secret": "...", "refresh_token": "..." }
// (A Google "installed" client JSON with client_id/client_secret plus a refresh_token also works.)
// Nothing is uploaded unless --dry-run is absent. No browser sign-in is attempted here.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { ROOT, humanBytes } from "./lib/studio.mjs";

const args = process.argv.slice(2);
function arg(name, def = null) {
  const i = args.indexOf(name);
  if (i === -1) return def;
  const v = args[i + 1];
  if (!v || v.startsWith("--")) throw new Error(`missing value for ${name}`);
  return v;
}
const has = (name) => args.includes(name);
const usage = `Usage: node scripts/upload-youtube.mjs --listing <listing.json> [options]

Options:
  --listing <file>      listing JSON (out/video-*/listing.horizontal.json or listing.vertical.json)  [required]
  --credentials <file>  saved OAuth token JSON (default: $YOUTUBE_CREDENTIALS or ~/.config/opencodepers-studio/youtube-token.json)
  --privacy <state>     public | unlisted | private (default: the listing's privacyStatus, which is "unlisted")
  --title <text>        override the listing title
  --description <file>  override the listing description with a text file
  --dry-run             validate everything and print the exact plan; do not contact Google
  --skip-thumbnail      do not set the thumbnail (upload video + metadata only)
  --no-wait             accepted for symmetry; the upload is a single blocking request
  -h, --help            show this help
`;
if (has("-h") || has("--help") || args.length === 0) { console.log(usage); process.exit(args.length === 0 ? 1 : 0); }

function die(msg) { console.error("upload-youtube: " + msg); process.exit(1); }
function loadCreds(file) {
  if (!fs.existsSync(file)) return null;
  const raw = JSON.parse(fs.readFileSync(file, "utf8"));
  const c = raw.installed || raw.web || raw;
  const client_id = c.client_id || raw.clientId;
  const client_secret = c.client_secret || raw.clientSecret;
  const refresh_token = c.refresh_token || raw.refreshToken || raw.refresh_token;
  if (!client_id || !client_secret || !refresh_token) return { invalid: true, keys: Object.keys(raw) };
  return { client_id, client_secret, refresh_token };
}

async function main() {
  const listingPath = arg("--listing");
  if (!listingPath) die("--listing is required\n\n" + usage);
  const absListing = path.resolve(ROOT, listingPath);
  if (!fs.existsSync(absListing)) die(`listing not found: ${listingPath}`);
  const L = JSON.parse(fs.readFileSync(absListing, "utf8"));
  const dir = path.dirname(absListing);
  const videoPath = path.resolve(dir, L.videoFile);
  const thumbPath = path.resolve(dir, L.thumbnailFile);
  const privacy = arg("--privacy", L.privacyStatus || "unlisted");
  if (!["public", "unlisted", "private"].includes(privacy)) die(`invalid --privacy "${privacy}" (use public, unlisted or private)`);
  const title = arg("--title", L.title);
  const descFile = arg("--description");
  const description = descFile ? fs.readFileSync(path.resolve(ROOT, descFile), "utf8") : L.description;
  const tags = L.tags || [];

  // ---- validation (same checks as a real upload) ----
  const errs = [];
  if (!fs.existsSync(videoPath)) errs.push(`video file missing: ${path.relative(ROOT, videoPath)}`);
  if (!fs.existsSync(thumbPath)) errs.push(`thumbnail file missing: ${path.relative(ROOT, thumbPath)}`);
  if (!title || title.length > 100) errs.push(`title must be 1..100 chars (is ${title ? title.length : 0})`);
  if (!description || description.length > 5000) errs.push(`description must be 1..5000 chars (is ${description ? description.length : 0})`);
  if (tags.length > 500) errs.push("too many tags (max 500)");
  if (tags.join(",").length > 500) errs.push(`tags exceed YouTube's 500-character limit (${tags.join(",").length})`);
  if (!/^[A-Za-z0-9_-]{11}$/.test(String(L.categoryId || "")) && !/^\d+$/.test(String(L.categoryId || ""))) errs.push(`categoryId looks wrong: ${L.categoryId}`);
  if (errs.length) die("listing validation failed:\n  - " + errs.join("\n  - "));

  const credsFile = path.resolve(arg("--credentials", process.env.YOUTUBE_CREDENTIALS || path.join(os.homedir(), ".config/opencodepers-studio/youtube-token.json")));
  const creds = loadCreds(credsFile);
  const videoBytes = fs.statSync(videoPath).size;

  console.log("YouTube upload plan");
  console.log("  listing:    " + path.relative(ROOT, absListing));
  console.log("  video:      " + path.relative(ROOT, videoPath) + ` (${humanBytes(videoBytes)})`);
  console.log("  thumbnail:  " + path.relative(ROOT, thumbPath) + (has("--skip-thumbnail") ? " (skipped)" : ""));
  console.log("  title:      " + title);
  console.log("  privacy:    " + privacy + (privacy === "public" ? "  (public!)" : ""));
  console.log("  category:   " + L.categoryId + " · language " + (L.defaultLanguage || "en") + " · made for kids: " + (L.madeForKids ? "yes" : "no"));
  console.log("  tags:       " + tags.length + " tags, " + tags.join(",").length + "/500 chars");
  console.log("  description:" + description.length + " chars, chapters start: " + (/^0:00/m.test(description) ? "yes" : "NO"));
  console.log("  credentials:" + (creds ? (creds.invalid ? `INVALID (${credsFile})` : `saved sign-in found (${credsFile})`) : `not found at ${credsFile}`));

  if (has("--dry-run")) {
    if (creds && creds.invalid) die(`credentials file exists but has no client_id/client_secret/refresh_token: ${credsFile}`);
    console.log("DRY RUN: nothing was sent to YouTube. Listing and files are valid.");
    return;
  }
  if (!creds) die(`no saved sign-in at ${credsFile}. Export the OAuth token JSON (client_id, client_secret, refresh_token) after the Google account is back, then rerun without --dry-run.`);
  if (creds.invalid) die(`credentials file is missing client_id, client_secret or refresh_token: ${credsFile}`);

  // ---- 1. exchange refresh token for an access token ----
  const tokRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: creds.client_id, client_secret: creds.client_secret, refresh_token: creds.refresh_token, grant_type: "refresh_token" }),
  });
  const tok = await tokRes.json().catch(() => ({}));
  if (!tokRes.ok || !tok.access_token) die(`token refresh failed (${tokRes.status}): ${tok.error || ""} ${tok.error_description || JSON.stringify(tok).slice(0, 300)}`);
  const auth = { Authorization: `Bearer ${tok.access_token}` };

  // ---- 2. start a resumable upload session ----
  const snippet = {
    title, description, tags, categoryId: String(L.categoryId),
    defaultLanguage: L.defaultLanguage || "en", defaultAudioLanguage: L.defaultLanguage || "en",
  };
  const status = { privacyStatus: privacy, selfDeclaredMadeForKids: !!L.madeForKids };
  const initRes = await fetch("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status", {
    method: "POST",
    headers: { ...auth, "Content-Type": "application/json; charset=UTF-8", "X-Upload-Content-Type": "video/mp4", "X-Upload-Content-Length": String(videoBytes) },
    body: JSON.stringify({ snippet, status }),
  });
  if (!initRes.ok) die(`could not start upload (${initRes.status}): ${(await initRes.text()).slice(0, 800)}`);
  const uploadUrl = initRes.headers.get("location");
  if (!uploadUrl) die("YouTube did not return a resumable upload URL");

  // ---- 3. upload the MP4 bytes ----
  console.log(`uploading ${humanBytes(videoBytes)} to YouTube as "${privacy}" ...`);
  const vidRes = await fetch(uploadUrl, { method: "PUT", headers: { "Content-Type": "video/mp4", "Content-Length": String(videoBytes) }, body: fs.readFileSync(videoPath) });
  const vid = await vidRes.json().catch(() => ({}));
  if (!vidRes.ok || !vid.id) die(`video upload failed (${vidRes.status}): ${JSON.stringify(vid).slice(0, 800)}`);
  console.log(`uploaded: https://youtu.be/${vid.id} (status: ${vid.status?.privacyStatus || privacy})`);

  // ---- 4. set the thumbnail ----
  let thumbOk = null;
  if (!has("--skip-thumbnail")) {
    const thRes = await fetch(`https://www.googleapis.com/upload/youtube/v3/thumbnails/set?videoId=${encodeURIComponent(vid.id)}`, {
      method: "POST", headers: { ...auth, "Content-Type": "image/png" }, body: fs.readFileSync(thumbPath),
    });
    const th = await thRes.json().catch(() => ({}));
    thumbOk = thRes.ok;
    if (!thRes.ok) console.error(`warning: video uploaded, but thumbnail was not set (${thRes.status}): ${th.error?.message || JSON.stringify(th).slice(0, 400)}`);
    else console.log("thumbnail set: " + (th.items?.[0]?.default?.url || "ok"));
  }

  const result = { uploadedAt: new Date().toISOString(), listing: path.relative(ROOT, absListing), videoId: vid.id, url: `https://youtu.be/${vid.id}`, privacyStatus: vid.status?.privacyStatus || privacy, thumbnailSet: thumbOk, title, videoFile: path.basename(videoPath) };
  const outFile = path.join(dir, `upload-result.${L.orientation || "cut"}.json`);
  fs.writeFileSync(outFile, JSON.stringify(result, null, 2) + "\n");
  console.log("wrote " + path.relative(ROOT, outFile));
  console.log("Review it at https://studio.youtube.com/video/" + vid.id + "/edit");
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((e) => die(e.stack || String(e)));
}
