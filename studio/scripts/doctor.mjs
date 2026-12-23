// Environment + asset doctor: tells you what is present and what is missing before capture/render/check.
import fs from "node:fs";
import path from "node:path";
import { ROOT, CAP, CLIPS, OUT, FFMPEG, FFPROBE, run, readJSON, humanBytes } from "./lib/studio.mjs";

const rows = [];
const add = (ok, label, detail = "") => rows.push({ ok: !!ok, label, detail });
const exists = (rel) => fs.existsSync(path.join(ROOT, rel));

add(parseInt(process.versions.node, 10) >= 20, "Node.js", process.versions.node);
for (const [name, bin] of [["ffmpeg", FFMPEG], ["ffprobe", FFPROBE]]) {
  try { const r = run(bin, ["-version"], { check: false }); const line = (r.stdout || "").split("\n")[0]; add(r.status === 0, name, line || bin); }
  catch (e) { add(false, name, "not runnable: " + e.message); }
}
try {
  const { chromium } = await import("playwright");
  const exe = chromium.executablePath();
  add(fs.existsSync(exe), "Playwright Chromium", exe);
} catch (e) { add(false, "Playwright Chromium", e.message); }

for (const rel of ["assets/vendor/primer.css", "assets/vendor/primer-primitives-dark.css", "assets/fonts/NotoSans.ttf", "assets/fonts/NotoSansMono.ttf", "assets/fonts.css", "scenes/studio.js", "assets/studio.css", "assets/scenes.css"]) {
  add(exists(rel), `asset ${rel}`, exists(rel) ? humanBytes(fs.statSync(path.join(ROOT, rel)).size) : "missing");
}
const clips = [
  ["velith-flow-desktop", "Velith flow.html 1440x810, real pointer"],
  ["velith-flow-mobile", "Velith flow.html 390x844 native"],
  ["velith-orbit", "Velith orbit.html 1440x810"],
  ["velith-playground", "Velith playground.html compile + run"],
  ["gouge-stages", "Gouge 5 stage renders"],
  ["gouge-turntable", "Gouge 48-frame turntable"],
  ["openember-fireball", "OpenEmber 60-frame fireball"],
];
for (const [id, label] of clips) {
  const p = path.join(CLIPS, id, "clip.json");
  if (!fs.existsSync(p)) { add(false, `clip ${id}`, "missing"); continue; }
  const c = readJSON(p);
  add(true, `clip ${id}`, `${c.frameCount} frames ${c.width}x${c.height} · ${label}`);
}
for (const rel of ["captures/velith/terminal/evidence.json", "captures/velith/summary.json", "captures/tools/summary.json", "captures/velith/raw/playground/capture.json"]) {
  add(exists(rel), rel, exists(rel) ? humanBytes(fs.statSync(path.join(ROOT, rel)).size) : "missing");
}
for (const rel of ["scenes/velith-horizontal.html", "scenes/velith-vertical.html", "scenes/tools-horizontal.html", "scenes/tools-vertical.html", "scenes/thumb-velith.html", "scenes/thumb-tools.html"]) add(exists(rel), rel, exists(rel) ? "present" : "missing");
const outs = [
  "out/video-1-velith/velith-v0.66.0-horizontal-1080p.mp4", "out/video-1-velith/velith-v0.66.0-vertical-1080x1920.mp4",
  "out/video-2-3d-tools/gouge-openember-horizontal-1080p.mp4", "out/video-2-3d-tools/gouge-openember-vertical-1080x1920.mp4",
  "out/video-1-velith/thumbnail.png", "out/video-2-3d-tools/thumbnail.png",
  "out/video-1-velith/listing.horizontal.md", "out/video-1-velith/listing.vertical.md",
  "out/video-2-3d-tools/listing.horizontal.md", "out/video-2-3d-tools/listing.vertical.md",
  "videos.html", "README.md",
];
for (const rel of outs) add(exists(rel), rel, exists(rel) ? humanBytes(fs.statSync(path.join(ROOT, rel)).size) : "missing / not built yet");

let bad = 0;
for (const r of rows) {
  if (!r.ok) bad++;
  console.log(`${r.ok ? "ok  " : "MISS"}  ${r.label.padEnd(46)} ${r.detail}`);
}
console.log(`\ndoctor: ${rows.length - bad}/${rows.length} present${bad ? `, ${bad} missing` : ""}`);
console.log("note: YouTube upload is intentionally not attempted (channel account locked). Use scripts/upload-youtube.mjs --dry-run to validate listings.");
process.exit(bad ? 1 : 0);
