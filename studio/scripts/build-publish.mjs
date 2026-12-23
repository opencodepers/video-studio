// Build studio/PUBLISH.md from scripts/publish-template.md and the exact listing JSON files.
// Every title, description and tag list is copied byte-for-byte from the listings.
import fs from "node:fs";
import path from "node:path";
import { ROOT, OUT, readJSON, writeText } from "./lib/studio.mjs";

const WATCH = "https://opencodepers.github.io/studio/watch.html";
const listings = {
  v1h: readJSON(path.join(OUT, "video-1-velith/listing.horizontal.json")),
  v1v: readJSON(path.join(OUT, "video-1-velith/listing.vertical.json")),
  v2h: readJSON(path.join(OUT, "video-2-3d-tools/listing.horizontal.json")),
  v2v: readJSON(path.join(OUT, "video-2-3d-tools/listing.vertical.json")),
};
const assets = readJSON(path.join(OUT, "release-assets.json"));

const V1_BLUESKY = `Draw it. Prove it. Velith v0.66.0 is a language for apps that draw and prove things: live canvas, browser playground, 18-theorem checker. Real footage, 79 s. Watch all four cuts: ${WATCH}`;
const V1_MASTODON = `Draw it. Prove it.

Velith v0.66.0 is a language for apps that draw and prove things. Real footage: live canvas, browser playground, velith prove (18 theorems, 180 steps) and velith explain --check (248 claims, then the stale-claim test).

All four cuts (horizontal + vertical): ${WATCH}

#velith #wasm #proofchecker #opencodepers`;
const V1_TIKTOK = `Draw it. Prove it. Velith v0.66.0: real live canvas, browser playground and an 18-theorem checker. Real footage, no voiceover. Full cuts: ${WATCH} #velith #wasm #proofchecker #techtok`;

const V2_BLUESKY = `Sculpt. Burn. Render. Gouge v1.10.0 sculpts a head to 574,696 triangles. OpenEmber v0.28.0 simulates and renders a 64-cubed fireball. Real renders, 53 s. Watch all four cuts: ${WATCH}`;
const V2_MASTODON = `Sculpt. Burn. Render.

Real renders from Gouge v1.10.0 (a head grown to 574,696 triangles with 11 stroke groups, plus a 48-frame turntable and baked maps) and OpenEmber v0.28.0 (a 64-cubed fireball simulated at 60 fps and rendered to 60 frames).

All four cuts (horizontal + vertical): ${WATCH}

#gouge #openember #3dart #vulkan #opencodepers`;
const V2_TIKTOK = `Sculpt. Burn. Render. Gouge v1.10.0 grows a head to 574,696 triangles. OpenEmber v0.28.0 renders a 64-cubed fireball. Real renders, no voiceover. Full cuts: ${WATCH} #gouge #openember #3dart #vulkan #techtok`;

const len = (s) => [...s].length;
for (const [name, s, limit] of [["V1_BLUESKY", V1_BLUESKY, 300], ["V2_BLUESKY", V2_BLUESKY, 300], ["V1_MASTODON", V1_MASTODON, 500], ["V2_MASTODON", V2_MASTODON, 500], ["V1_TIKTOK", V1_TIKTOK, 2200], ["V2_TIKTOK", V2_TIKTOK, 2200]]) {
  if (len(s) > limit) throw new Error(`${name} is ${len(s)} chars, over the ${limit} limit`);
}

const tags = (L) => L.tags.join(", ");
const tokens = {
  V1_TITLE_H: listings.v1h.title, V1_TITLE_V: listings.v1v.title,
  V1_DESC_H: listings.v1h.description, V1_DESC_V: listings.v1v.description,
  V1_TAGS: tags(listings.v1h), V1_TAG_COUNT: String(listings.v1h.tags.length), V1_TAG_CHARS: String(listings.v1h.tags.join(",").length),
  V2_TITLE_H: listings.v2h.title, V2_TITLE_V: listings.v2v.title,
  V2_DESC_H: listings.v2h.description, V2_DESC_V: listings.v2v.description,
  V2_TAGS: tags(listings.v2h), V2_TAG_COUNT: String(listings.v2h.tags.length), V2_TAG_CHARS: String(listings.v2h.tags.join(",").length),
  V1_BLUESKY, V1_BLUESKY_COUNT: String(len(V1_BLUESKY)),
  V1_MASTODON, V1_MASTODON_COUNT: String(len(V1_MASTODON)),
  V1_TIKTOK,
  V2_BLUESKY, V2_BLUESKY_COUNT: String(len(V2_BLUESKY)),
  V2_MASTODON, V2_MASTODON_COUNT: String(len(V2_MASTODON)),
  V2_TIKTOK,
};
if (tags(listings.v1h) !== tags(listings.v1v)) throw new Error("v1 tags differ between cuts");
if (tags(listings.v2h) !== tags(listings.v2v)) throw new Error("v2 tags differ between cuts");

let md = fs.readFileSync(path.join(ROOT, "scripts/publish-template.md"), "utf8");
// Check every release asset is listed with its exact byte size before replacing tokens.
const total = assets.reduce((s, a) => s + a.size, 0);
for (const a of assets) {
  if (!md.includes(a.name)) throw new Error("PUBLISH template does not mention release asset: " + a.name);
  if (!md.includes(a.size.toLocaleString("en-US"))) throw new Error(`PUBLISH template does not contain byte size ${a.size.toLocaleString("en-US")} for ${a.name}`);
}
if (!md.includes(total.toLocaleString("en-US"))) throw new Error("PUBLISH template does not contain total byte size " + total);

const missing = [];
md = md.replace(/\{\{([A-Z0-9_]+)\}\}/g, (m, k) => {
  if (!(k in tokens)) { missing.push(k); return m; }
  return tokens[k];
});
if (missing.length) throw new Error("unknown template tokens: " + missing.join(", "));

// Verify exact listing titles, tags and first/last description lines are present.
for (const [key, L] of Object.entries(listings)) {
  for (const needle of [L.title, tags(L), L.description.split("\n")[0], L.description.split("\n").slice(-1)[0]]) {
    if (!md.includes(needle)) throw new Error(`PUBLISH.md is missing exact ${key} listing text: ${needle.slice(0, 60)}`);
  }
}
const outPath = path.join(ROOT, "PUBLISH.md");
writeText(outPath, md);
console.log(`PUBLISH.md written: ${Buffer.byteLength(md)} bytes`);
console.log(`social lengths: v1 bluesky ${len(V1_BLUESKY)}/300, mastodon ${len(V1_MASTODON)}/500, tiktok ${len(V1_TIKTOK)}; v2 bluesky ${len(V2_BLUESKY)}/300, mastodon ${len(V2_MASTODON)}/500, tiktok ${len(V2_TIKTOK)}`);
console.log(`exact tags: v1 ${listings.v1h.tags.length} tags / ${tags(listings.v1h).length} chars; v2 ${listings.v2h.tags.length} tags / ${tags(listings.v2h).length} chars`);
