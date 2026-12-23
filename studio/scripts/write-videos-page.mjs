// Generate the plain Primer videos page (videos.html) from the real files on disk.
import fs from "node:fs";
import path from "node:path";
import { ROOT, OUT, readJSON, ffprobe, humanBytes, writeText, fmtDuration, dateStamp } from "./lib/studio.mjs";

const defs = [
  {
    n: 1, dir: "video-1-velith", name: "Velith v0.66.0", accent: "var(--velith-orange, #ff4b1f)",
    blurb: "Real footage of the Velith v0.66.0 live site (flow.html, orbit.html, 390 px mobile, playground.html) and a real terminal running <code>velith prove</code> and <code>velith explain --check</code> from the v0.66.0 release tarball.",
    cuts: [
      { label: "Horizontal · 1920×1080 · 30 fps", file: "velith-v0.66.0-horizontal-1080p.mp4", listingBase: "listing.horizontal" },
      { label: "Vertical · 1080×1920 · 30 fps", file: "velith-v0.66.0-vertical-1080x1920.mp4", listingBase: "listing.vertical" },
    ],
    versions: "Filmed: Velith v0.66.0 (release 23 Dec 2026) · proof: 18 theorems, 180 steps · explain: 227 + 21 claims",
  },
  {
    n: 2, dir: "video-2-3d-tools", name: "Gouge + OpenEmber", accent: "var(--velith-orange, #ff4b1f)",
    blurb: "Real renders from Gouge v1.10.0 (5 sculpt stage renders, 574,696 triangles, 48-frame turntable, normal + AO bakes) and OpenEmber v0.28.0 (a 64³ fireball simulated and rendered to 60 PNG frames).",
    cuts: [
      { label: "Horizontal · 1920×1080 · 30 fps", file: "gouge-openember-horizontal-1080p.mp4", listingBase: "listing.horizontal" },
      { label: "Vertical · 1080×1920 · 30 fps", file: "gouge-openember-vertical-1080x1920.mp4", listingBase: "listing.vertical" },
    ],
    versions: "Filmed: Gouge v1.10.0 (official binary) + OpenEmber v0.28.0 (built from source, lavapipe Vulkan) · 23 Dec 2026",
  },
];

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
function statLine(cut) {
  const p = path.join(OUT, cut.dir, cut.file);
  const pr = ffprobe(p);
  const vs = pr.streams.find((s) => s.codec_type === "video");
  const as = pr.streams.find((s) => s.codec_type === "audio");
  return { bytes: fs.statSync(p).size, dur: parseFloat(pr.format.duration), vs, as };
}

let cards = "";
for (const d of defs) {
  const dir = path.join(OUT, d.dir);
  const thumb = path.join(dir, "thumbnail.png");
  const thumbOk = fs.existsSync(thumb);
  const cutsHtml = d.cuts.map((c) => {
    const st = statLine({ ...c, dir: d.dir });
    const rel = `out/${d.dir}/${c.file}`;
    return `<div class="cut">
      <video controls preload="metadata" playsinline poster="${thumbOk ? `out/${d.dir}/thumbnail.png` : ""}" width="${st.vs.width}" height="${st.vs.height}">
        <source src="${rel}" type="video/mp4">
        Your browser cannot play this MP4. <a href="${rel}">Download it</a>.
      </video>
      <div class="cut-meta">
        <div><strong>${esc(c.label)}</strong> · ${fmtDuration(st.dur)} · ${humanBytes(st.bytes)} · H.264 ${st.vs.width}×${st.vs.height} · ${st.vs.pix_fmt} · AAC ${st.as?.channels ?? 0}ch ${st.as?.sample_rate ?? ""} Hz</div>
        <div class="file-row">
          <a href="${rel}">MP4</a> · <a href="out/${d.dir}/${c.file.replace(/\.mp4$/, ".wav")}">audio stem (WAV)</a> ·
          listing: <a href="out/${d.dir}/${c.listingBase}.md">Markdown</a> · <a href="out/${d.dir}/${c.listingBase}.json">JSON</a>
        </div>
      </div>
    </div>`;
  }).join("\n");
  const L = readJSON(path.join(dir, "listing.horizontal.json"));
  cards += `<section class="Box video-card" id="video-${d.n}">
    <div class="Box-header">
      <span class="Label Label--accent">Video ${d.n}</span>
      <h2 class="h2">${esc(d.name)}</h2>
      <span class="Label">${esc(L.durationSeconds.toFixed(1))} s horizontal · ${esc(d.cuts[1] ? statLine({ ...d.cuts[1], dir: d.dir }).dur.toFixed(1) : "")} s vertical</span>
    </div>
    <div class="Box-body">
      <div class="video-top">
        ${thumbOk ? `<a href="out/${d.dir}/thumbnail.png"><img class="thumb" src="out/${d.dir}/thumbnail.png" alt="Thumbnail for ${esc(d.name)}" width="320" height="180"></a>` : ""}
        <div class="video-info">
          <p>${d.blurb}</p>
          <p class="color-fg-muted">${esc(d.versions)}</p>
          <p><strong>YouTube title:</strong> ${esc(L.title)}</p>
          <p class="file-row">
            <a href="out/${d.dir}/thumbnail.png">thumbnail.png</a> ·
            <a href="out/${d.dir}/listing.horizontal.md">listing.horizontal.md</a> ·
            <a href="out/${d.dir}/listing.vertical.md">listing.vertical.md</a> ·
            <a href="out/${d.dir}/render-meta.json">render-meta.json</a>
          </p>
          <p class="color-fg-muted">Scenes: <code>scenes/${d.dir === "video-1-velith" ? "velith-horizontal.html" : "tools-horizontal.html"}</code>, <code>scenes/${d.dir === "video-1-velith" ? "velith-vertical.html" : "tools-vertical.html"}</code>, <code>scenes/${d.dir === "video-1-velith" ? "thumb-velith.html" : "thumb-tools.html"}</code></p>
        </div>
      </div>
      <div class="cuts">${cutsHtml}</div>
    </div>
  </section>`;
}

const html = `<!doctype html>
<html lang="en" data-color-mode="dark" data-dark-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>opencodepers video studio — videos</title>
<link rel="stylesheet" href="assets/vendor/primer-primitives-dark.css">
<link rel="stylesheet" href="assets/fonts.css">
<link rel="stylesheet" href="assets/vendor/primer.css">
<style>
  :root { color-scheme: dark; }
  body { margin: 0; background: var(--color-canvas-default); color: var(--color-fg-default); font-family: "Noto Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }
  .wrap { max-width: 1280px; margin: 0 auto; padding: 32px 24px 64px; }
  .masthead { border-bottom: 1px solid var(--color-border-default); padding-bottom: 20px; margin-bottom: 24px; }
  .masthead h1 { font-size: 32px; font-weight: 700; letter-spacing: -0.02em; margin: 0 0 6px; }
  .masthead p { color: var(--color-fg-muted); margin: 4px 0; }
  .video-card { margin-bottom: 24px; }
  .video-card .Box-header { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; padding: 16px 20px; }
  .video-card .Box-header h2 { margin: 0; font-size: 22px; flex: 1; }
  .Box-body { padding: 20px; }
  .video-top { display: flex; gap: 20px; flex-wrap: wrap; margin-bottom: 20px; }
  .thumb { border-radius: 8px; border: 1px solid var(--color-border-default); display: block; }
  .video-info { flex: 1; min-width: 300px; }
  .video-info p { margin: 0 0 8px; line-height: 1.5; }
  .cuts { display: grid; grid-template-columns: repeat(auto-fit, minmax(420px, 1fr)); gap: 20px; }
  .cut video { width: 100%; height: auto; border-radius: 8px; border: 1px solid var(--color-border-default); background: #000; display: block; }
  .cut-meta { margin-top: 10px; font-size: 14px; color: var(--color-fg-muted); line-height: 1.55; }
  .cut-meta strong { color: var(--color-fg-default); }
  .file-row { font-family: "Noto Sans Mono", ui-monospace, monospace; font-size: 13px; }
  .Label--accent { background: #ff4b1f; color: #010409; border-color: transparent; font-weight: 700; }
  .Label { display: inline-block; padding: 0 10px; font-size: 12px; font-weight: 600; line-height: 22px; border: 1px solid var(--color-border-default); border-radius: 2em; color: var(--color-fg-muted); }
  code, .mono { font-family: "Noto Sans Mono", ui-monospace, monospace; font-size: 0.92em; }
  a { color: var(--color-fg-accent, #4493f8); }
  .foot { color: var(--color-fg-muted); font-size: 13px; border-top: 1px solid var(--color-border-default); padding-top: 16px; margin-top: 28px; }
  .note { background: var(--color-attention-subtle, #272115); border: 1px solid var(--color-attention-muted, #9e6a03); border-radius: 6px; padding: 12px 16px; margin-bottom: 24px; font-size: 14px; line-height: 1.5; }
  @media (max-width: 640px) { .cuts { grid-template-columns: 1fr; } }
</style>
</head>
<body>
<div class="wrap">
  <header class="masthead">
    <h1>opencodepers video studio</h1>
    <p>Real footage of opencodepers apps, cut in Primer-styled scenes to 1080p MP4. Generated ${esc(dateStamp())} · <a href="README.md">README</a> · <a href="out/check-report.json">check report</a> · <a href="videos.json">videos.json</a></p>
  </header>
  <div class="note"><strong>Upload status:</strong> YouTube upload is not done. The channel's Google account (<code>cudic.games@gmail.com</code>) is locked and sign-in expired. Finished MP4s, thumbnails and listings are here; <code>scripts/upload-youtube.mjs</code> uploads any listing with a saved OAuth token once the account is back (see README).</div>
  ${cards}
  <p class="foot">Every video on this page is built from real captures of the named app versions: no stock footage, no AI-generated product images, no invented numbers. Music is generated in-studio. Source scenes, capture scripts and raw captures are in this studio folder.</p>
</div>
</body>
</html>
`;
writeText(path.join(ROOT, "videos.html"), html);

// machine-readable index too
const index = defs.map((d) => ({
  id: `video-${d.n}`, name: d.name, dir: `out/${d.dir}`, blurb: d.blurb.replace(/<[^>]+>/g, ""), versions: d.versions,
  thumbnail: `out/${d.dir}/thumbnail.png`,
  cuts: d.cuts.map((c) => {
    const st = statLine({ ...c, dir: d.dir });
    return { label: c.label, file: `out/${d.dir}/${c.file}`, bytes: st.bytes, size: humanBytes(st.bytes), durationSeconds: +st.dur.toFixed(3), width: st.vs.width, height: st.vs.height, fps: st.vs.r_frame_rate, videoCodec: st.vs.codec_name, audio: { codec: st.as?.codec_name, channels: st.as?.channels, sampleRate: st.as?.sample_rate }, listingMd: `out/${d.dir}/${c.listingBase}.md`, listingJson: `out/${d.dir}/${c.listingBase}.json` };
  }),
}));
writeText(path.join(ROOT, "videos.json"), JSON.stringify({ generatedAt: new Date().toISOString(), uploadStatus: "not uploaded: channel Google account locked", videos: index }, null, 2) + "\n");
console.log("videos.html + videos.json written");
