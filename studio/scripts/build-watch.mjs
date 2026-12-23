// Build studio/watch.html: a Primer-only watch page that plays the four public release MP4s,
// shows both thumbnails and the full listing text. Deterministic, no network at build time.
import fs from "node:fs";
import path from "node:path";
import { ROOT, OUT, readJSON, writeText, humanBytes, ffprobe } from "./lib/studio.mjs";

const TAG = "videos-2026-12-23";
const RELEASE_BASE = `https://github.com/opencodepers/video-studio/releases/download/${TAG}`;
const RELEASE_URL = `https://github.com/opencodepers/video-studio/releases/tag/${TAG}`;
const REPO_URL = "https://github.com/opencodepers/video-studio";
const PUBLISH_URL = `${REPO_URL}/blob/main/studio/PUBLISH.md`;
const WATCH_URL = "https://opencodepers.github.io/studio/watch.html";

const assets = readJSON(path.join(OUT, "release-assets.json"));
const assetUrl = (name) => `${RELEASE_BASE}/${name}`;
const assetSize = (name) => { const a = assets.find((x) => x.name === name); if (!a) throw new Error("release asset missing from manifest: " + name); return a.size; };

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const fmtDur = (sec) => { const m = Math.floor(sec / 60); const s = sec - m * 60; return `${m}:${s < 10 ? "0" : ""}${s.toFixed(1)}`; };

const VIDEOS = [
  {
    n: 1, dir: "video-1-velith", title: "Velith v0.66.0", tagline: "Draw it. Prove it.",
    lede: "Real footage of the Velith v0.66.0 live site and a real terminal running <code>velith prove</code> and <code>velith explain --check</code> from the v0.66.0 release tarball.",
    versions: "Filmed: Velith v0.66.0 (released 23 Dec 2026) · 18 theorems, 180 steps · 227 + 21 claims · 156 particles · 96-point orbit cloud",
    thumbAsset: "velith-v0.66.0-thumbnail.png",
    cuts: [
      { key: "h", label: "Horizontal", dims: "1920×1080", asset: "velith-v0.66.0-horizontal-1080p.mp4", listingBase: "listing.horizontal", listingAssetBase: "velith-v0.66.0-listing.horizontal", orientation: "landscape" },
      { key: "v", label: "Vertical", dims: "1080×1920", asset: "velith-v0.66.0-vertical-1080x1920.mp4", listingBase: "listing.vertical", listingAssetBase: "velith-v0.66.0-listing.vertical", orientation: "portrait" },
    ],
  },
  {
    n: 2, dir: "video-2-3d-tools", title: "Gouge + OpenEmber", tagline: "Sculpt. Burn. Render.",
    lede: "Real renders from Gouge v1.10.0 and OpenEmber v0.28.0: a sculpt that grows to 574,696 triangles, a 48-frame turntable, baked maps, and a 64³ fireball rendered to 60 PNG frames.",
    versions: "Filmed: Gouge v1.10.0 (official Linux binary) + OpenEmber v0.28.0 (built from source, lavapipe Vulkan) · 23 Dec 2026",
    thumbAsset: "gouge-openember-thumbnail.png",
    cuts: [
      { key: "h", label: "Horizontal", dims: "1920×1080", asset: "gouge-openember-horizontal-1080p.mp4", listingBase: "listing.horizontal", listingAssetBase: "gouge-openember-listing.horizontal", orientation: "landscape" },
      { key: "v", label: "Vertical", dims: "1080×1920", asset: "gouge-openember-vertical-1080x1920.mp4", listingBase: "listing.vertical", listingAssetBase: "gouge-openember-listing.vertical", orientation: "portrait" },
    ],
  },
];

// fill real durations for header counters
for (const v of VIDEOS) {
  v.cutsMeta = v.cuts.map((c) => +parseFloat(ffprobe(path.join(OUT, v.dir, readJSON(path.join(OUT, v.dir, `${c.listingBase}.json`)).videoFile)).format.duration).toFixed(3));
}

function videoBlock(v) {
  const dir = path.join(OUT, v.dir);
  const thumbSize = assetSize(v.thumbAsset);
  const thumbUrl = assetUrl(v.thumbAsset);
  const cutsHtml = v.cuts.map((c) => {
    const L = readJSON(path.join(dir, `${c.listingBase}.json`));
    const md = fs.readFileSync(path.join(dir, `${c.listingBase}.md`), "utf8");
    const mp4 = path.join(dir, L.videoFile);
    const pr = ffprobe(mp4);
    const vs = pr.streams.find((s) => s.codec_type === "video");
    const as = pr.streams.find((s) => s.codec_type === "audio");
    const size = assetSize(c.asset);
    const dur = +parseFloat(pr.format.duration).toFixed(3);
    const chapters = (L.chapters || []).map((ch) => `<li><span class="mono">${esc(ch.time)}</span> ${esc(ch.label)}</li>`).join("");
    const mdUrl = assetUrl(`${c.listingAssetBase}.md`);
    const jsonUrl = assetUrl(`${c.listingAssetBase}.json`);
    return `
      <div class="Box cut-card ${c.orientation}" id="cut-${v.n}-${c.key}">
        <div class="Box-header cut-head">
          <span class="Label Label--accent">${esc(c.label)} cut</span>
          <strong>${esc(c.dims)} · ${vs.r_frame_rate.replace("/1", "")} fps</strong>
          <span class="Counter" title="real duration">${fmtDur(dur)}</span>
        </div>
        <div class="Box-body cut-body">
          <div class="video-shell">
            <video class="watch-video" controls preload="metadata" playsinline poster="${thumbUrl}"
                   width="${vs.width}" height="${vs.height}" data-cut="video-${v.n}-${c.key}" data-expected-duration="${dur}"
                   aria-label="${esc(v.title)} — ${esc(c.label)} cut, ${esc(c.dims)}, ${fmtDur(dur)}">
              <source src="${assetUrl(c.asset)}" type="video/mp4">
              <div class="flash flash-warn">This browser cannot play MP4. <a href="${assetUrl(c.asset)}">Download the ${esc(c.label)} MP4</a>.</div>
            </video>
          </div>
          <p class="cut-meta color-fg-muted text-small">
            Real duration <strong>${fmtDur(dur)}</strong> · ${esc(c.dims)} · ${vs.codec_name.toUpperCase()} ${esc(vs.pix_fmt)} · ${as ? `AAC ${as.channels}ch ${as.sample_rate} Hz` : ""} · ${humanBytes(size)}.
            <a href="${assetUrl(c.asset)}">Download MP4</a>.
          </p>
          <div class="cut-files text-small">
            <a href="${mdUrl}">listing.md</a> · <a href="${jsonUrl}">listing.json</a> · <a href="${assetUrl(c.asset)}">MP4 (${humanBytes(size)})</a>
          </div>
          <details class="listing-details">
            <summary>Listing text · ${esc(c.label.toLowerCase())} cut (Markdown)</summary>
            <div class="listing-scroll" tabindex="0" role="region" aria-label="${esc(v.title)} ${esc(c.label)} listing text">
              <pre class="listing-text">${esc(md)}</pre>
            </div>
            <p class="text-small color-fg-muted mb-0">Also available as <a href="${mdUrl}">${esc(path.basename(mdUrl))}</a> and <a href="${jsonUrl}">${esc(path.basename(jsonUrl))}</a>.</p>
          </details>
          <details class="chapters-details">
            <summary>Chapters · ${esc(c.label.toLowerCase())} cut</summary>
            <ol class="chapters text-small">${chapters}</ol>
          </details>
        </div>
      </div>`;
  }).join("\n");

  return `
  <section class="Box video-section" id="video-${v.n}" aria-labelledby="video-${v.n}-title">
    <div class="Box-header video-head">
      <span class="Label Label--accent">Video ${v.n}</span>
      <h2 class="h2 mb-0" id="video-${v.n}-title">${esc(v.title)} <span class="color-fg-muted f5 text-normal">— ${esc(v.tagline)}</span></h2>
      <div class="head-labels">
        <span class="Label">Horizontal ${fmtDur(v.cutsMeta[0])}</span>
        <span class="Label">Vertical ${fmtDur(v.cutsMeta[1])}</span>
      </div>
    </div>
    <div class="Box-body">
      <div class="video-intro">
        <a class="thumb-link" href="${thumbUrl}" title="Open the 1280×720 thumbnail PNG">
          <img class="thumb-img" src="${thumbUrl}" width="1280" height="720" alt="${esc(v.title)} thumbnail: ${esc(v.tagline)}" data-thumb="${v.n}">
        </a>
        <div class="intro-text">
          <p class="intro-lede">${v.lede}</p>
          <p class="color-fg-muted text-small mb-2">${esc(v.versions)}</p>
          <p class="text-small mb-2">
            <span class="Label">thumbnail.png</span> 1280×720 · PNG · ${humanBytes(thumbSize)} —
            <a href="${thumbUrl}">download thumbnail</a>
          </p>
          <p class="text-small color-fg-muted mb-0">Every frame is real footage from the named app versions. No stock footage, no AI images. Music is generated in-studio. YouTube upload is not done yet (see the note above and the publish plan).</p>
        </div>
      </div>
      <div class="video-grid">
        ${cutsHtml}
      </div>
    </div>
  </section>`;
}

const filesRows = assets.map((a) => `<tr><td class="mono file-name"><a href="${a.browser_download_url}">${esc(a.name)}</a></td><td class="text-right mono">${humanBytes(a.size)}</td><td class="file-kind color-fg-muted">${a.name.endsWith(".mp4") ? "MP4 video" : a.name.endsWith(".png") ? "PNG thumbnail" : a.name.endsWith(".md") ? "Markdown listing" : "JSON listing"}</td></tr>`).join("\n");

const html = `<!doctype html>
<html lang="en" data-color-mode="dark" data-light-theme="light" data-dark-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Watch — opencodepers videos (Velith v0.66.0, Gouge v1.10.0 + OpenEmber v0.28.0)</title>
<meta name="description" content="Watch four real-footage videos from opencodepers: Velith v0.66.0, and Gouge v1.10.0 + OpenEmber v0.28.0. Primer-styled, public, no download needed.">
<link rel="canonical" href="${WATCH_URL}">
<meta property="og:title" content="Watch — opencodepers videos">
<meta property="og:description" content="Real footage of Velith v0.66.0 and Gouge v1.10.0 + OpenEmber v0.28.0. Four cuts, public and free to watch.">
<meta property="og:type" content="website">
<meta property="og:url" content="${WATCH_URL}">
<meta property="og:image" content="${assetUrl("velith-v0.66.0-thumbnail.png")}">
<link rel="stylesheet" href="assets/vendor/primer.css">
<link rel="stylesheet" href="assets/vendor/primer-primitives-dark.css">
<link rel="stylesheet" href="assets/vendor/primer-primitives-light.css">
<link rel="stylesheet" href="assets/fonts.css">
<script>
  // Apply the saved colour mode before first paint. Data lives in localStorage only.
  (function () {
    try {
      var m = localStorage.getItem("opencodepers-watch-theme");
      if (m === "dark" || m === "light" || m === "auto") document.documentElement.setAttribute("data-color-mode", m);
    } catch (e) {}
  })();
</script>
<style>
  /* Page layout only. Colours, type, borders and spacing come from Primer tokens and Primer components. */
  :root {
    --font-sans: -apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans", Helvetica, Arial, sans-serif;
    --font-mono: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, "Noto Sans Mono", "Liberation Mono", monospace;
    --watch-accent: #ff4b1f;
    --watch-accent-ink: #c4320a;
    --watch-on-accent: #010409;
  }
  [data-color-mode="dark"] { --watch-accent-ink: #ff9b7e; }
  @media (prefers-color-scheme: dark) { [data-color-mode="auto"] { --watch-accent-ink: #ff9b7e; } }
  *, *::before, *::after { box-sizing: border-box; }
  html { scrollbar-width: thin; scrollbar-color: var(--color-border-default) var(--color-canvas-subtle); }
  html, body { margin: 0; padding: 0; }
  body {
    font-family: var(--font-sans);
    font-size: 16px;
    line-height: 1.5;
    color: var(--color-fg-default);
    background: var(--color-canvas-default);
    -webkit-font-smoothing: antialiased;
    overflow-wrap: break-word;
  }
  /* Custom scrollbars, dark and light (Primer tokens). */
  ::-webkit-scrollbar { width: 12px; height: 12px; }
  ::-webkit-scrollbar-track { background: var(--color-canvas-subtle); }
  ::-webkit-scrollbar-thumb { background: var(--color-border-default); border-radius: 999px; border: 3px solid var(--color-canvas-subtle); }
  ::-webkit-scrollbar-thumb:hover { background: var(--color-fg-subtle); }
  ::-webkit-scrollbar-corner { background: var(--color-canvas-subtle); }
  .watch-wrap { max-width: 1200px; margin: 0 auto; padding: 0 24px; }
  .watch-header { background: var(--color-canvas-default); border-bottom: 1px solid var(--color-border-default); position: sticky; top: 0; z-index: 20; }
  .watch-header-inner { display: flex; align-items: center; justify-content: space-between; gap: 12px 16px; flex-wrap: wrap; padding-top: 12px; padding-bottom: 12px; }
  .watch-brand { display: flex; align-items: center; gap: 10px; min-width: 0; }
  .watch-mark { width: 36px; height: 36px; flex: none; display: inline-flex; align-items: center; justify-content: center; border-radius: 8px; background: var(--watch-accent); color: var(--watch-on-accent); font-family: var(--font-mono); font-weight: 800; font-size: 17px; letter-spacing: -0.04em; }
  .watch-title { font-size: 18px; font-weight: 700; letter-spacing: -0.015em; line-height: 1.2; }
  .watch-sub { font-size: 13px; color: var(--color-fg-muted); line-height: 1.3; }
  .watch-nav { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .theme-switch { display: inline-flex; gap: 0; }
  .theme-switch .btn { border-radius: 0; margin-left: -1px; }
  .theme-switch .btn:first-child { border-radius: 6px 0 0 6px; margin-left: 0; }
  .theme-switch .btn:last-child { border-radius: 0 6px 6px 0; }
  .theme-switch .btn[aria-pressed="true"] { background: var(--color-btn-primary-bg); color: var(--color-btn-primary-text); border-color: var(--color-btn-primary-border); position: relative; z-index: 1; }
  main.watch-wrap { padding-top: 28px; padding-bottom: 56px; }
  .hero { margin-bottom: 20px; }
  .hero h1 { font-size: 36px; line-height: 1.12; letter-spacing: -0.03em; margin: 0 0 10px; font-weight: 800; }
  .hero h1 em { font-style: normal; color: var(--watch-accent-ink); }
  .hero p { margin: 0; max-width: 820px; color: var(--color-fg-muted); font-size: 17px; }
  .hero p code, .intro-lede code { font-family: var(--font-mono); font-size: 0.92em; background: var(--color-canvas-subtle); border: 1px solid var(--color-border-muted); border-radius: 5px; padding: 1px 5px; white-space: nowrap; }
  .notice { margin-bottom: 24px; font-size: 14px; }
  .notice strong { font-weight: 700; }
  .notice code { font-family: var(--font-mono); font-size: 0.92em; }
  .video-section { margin-bottom: 28px; }
  .video-head { display: flex; align-items: center; gap: 10px 12px; flex-wrap: wrap; }
  .video-head h2 { flex: 1 1 320px; font-size: 24px; line-height: 1.25; letter-spacing: -0.02em; }
  .video-head h2 .f5 { font-size: 16px; }
  .Label--accent { background: var(--watch-accent); color: var(--watch-on-accent) !important; border-color: transparent !important; font-weight: 700; }
  .video-intro { display: grid; grid-template-columns: minmax(220px, 320px) minmax(0, 1fr); gap: 20px; align-items: start; margin-bottom: 20px; }
  .thumb-link { display: block; line-height: 0; border-radius: 8px; }
  .thumb-img { display: block; width: 100%; height: auto; aspect-ratio: 16 / 9; border-radius: 8px; border: 1px solid var(--color-border-default); background: #010409; }
  .intro-text { min-width: 0; }
  .intro-lede { margin: 0 0 8px; font-size: 16px; line-height: 1.55; }
  .video-grid { display: grid; grid-template-columns: minmax(0, 1.45fr) minmax(0, 1fr); gap: 20px; align-items: start; }
  .cut-card { min-width: 0; }
  .cut-head { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
  .cut-head strong { font-size: 14px; }
  .cut-head .Counter { margin-left: auto; font-family: var(--font-mono); }
  .cut-body { min-width: 0; }
  .video-shell { width: 100%; background: #010409; border-radius: 8px; overflow: hidden; border: 1px solid var(--color-border-default); }
  .cut-card.portrait .video-shell { max-width: 340px; margin: 0 auto; }
  .watch-video { display: block; width: 100%; height: auto; background: #010409; }
  .cut-card.landscape .watch-video { aspect-ratio: 16 / 9; }
  .cut-card.portrait .watch-video { aspect-ratio: 9 / 16; }
  .cut-meta { margin: 12px 0 6px; }
  .cut-files { font-family: var(--font-mono); margin-bottom: 12px; overflow-wrap: anywhere; }
  .listing-details, .chapters-details { border-top: 1px solid var(--color-border-default); padding-top: 10px; margin-top: 10px; font-size: 14px; }
  .listing-details summary, .chapters-details summary { cursor: pointer; font-weight: 600; color: var(--color-fg-default); }
  .listing-scroll { margin-top: 10px; max-height: 300px; overflow: auto; border: 1px solid var(--color-border-default); border-radius: 6px; background: var(--color-canvas-subtle); scrollbar-width: thin; scrollbar-color: var(--color-border-default) var(--color-canvas-subtle); }
  .listing-text { margin: 0; padding: 12px 14px; font-family: var(--font-mono); font-size: 12px; line-height: 1.55; color: var(--color-fg-default); white-space: pre-wrap; overflow-wrap: anywhere; word-break: break-word; }
  .chapters { margin: 10px 0 0; padding-left: 22px; columns: 2; column-gap: 24px; }
  .chapters li { margin-bottom: 4px; break-inside: avoid; }
  .chapters .mono { color: var(--color-fg-muted); margin-right: 4px; }
  .asset-table-wrap { overflow-x: auto; }
  .asset-table { width: 100%; border-collapse: collapse; font-size: 13px; }
  .asset-table th, .asset-table td { text-align: left; padding: 8px 12px; border-top: 1px solid var(--color-border-default); vertical-align: top; }
  .asset-table thead th { border-top: 0; color: var(--color-fg-muted); font-weight: 600; }
  .asset-table td.text-right, .asset-table th.text-right { text-align: right; white-space: nowrap; }
  .file-name { overflow-wrap: anywhere; }
  .watch-footer { margin-top: 28px; padding-top: 18px; border-top: 1px solid var(--color-border-default); color: var(--color-fg-muted); font-size: 13px; }
  .watch-footer p { margin: 0 0 6px; }
  @media (max-width: 900px) {
    .video-grid { grid-template-columns: minmax(0, 1fr); }
    .video-intro { grid-template-columns: minmax(0, 1fr); }
    .thumb-link { max-width: 420px; }
    .cut-card.portrait .video-shell { max-width: 320px; }
  }
  @media (max-width: 600px) {
    .watch-wrap { padding-left: 12px; padding-right: 12px; }
    .watch-header { position: static; }
    .watch-header-inner { padding-top: 10px; padding-bottom: 10px; }
    .hero h1 { font-size: 29px; }
    .hero p { font-size: 16px; }
    .video-head h2 { font-size: 21px; flex-basis: 100%; }
    .Box-body { padding: 12px; }
    .Box-header { padding: 11px 12px; }
    .video-section > .Box-body { padding: 12px 10px 12px; }
    .cut-card > .Box-body { padding: 10px 10px 12px; }
    .cut-card > .Box-header { padding: 10px 10px; gap: 6px 8px; }
    .chapters { columns: 1; }
    .cut-card.portrait .video-shell { max-width: 100%; }
    .watch-nav .btn { padding: 5px 10px; }
    .file-kind { display: none; }
    .asset-table th, .asset-table td { padding: 7px 8px; }
  }
</style>
</head>
<body>
<header class="watch-header">
  <div class="watch-wrap watch-header-inner">
    <div class="watch-brand">
      <span class="watch-mark" aria-hidden="true">oc</span>
      <div>
        <div class="watch-title">opencodepers <span class="Label">videos</span></div>
        <div class="watch-sub">Real footage · Primer scenes · 23 Dec 2026</div>
      </div>
    </div>
    <nav class="watch-nav" aria-label="Links and colour theme">
      <a class="btn btn-sm" href="${REPO_URL}">Source</a>
      <a class="btn btn-sm" href="${RELEASE_URL}">Release assets</a>
      <a class="btn btn-sm" href="${PUBLISH_URL}">Publish plan</a>
      <div class="theme-switch" role="group" aria-label="Colour mode">
        <button class="btn btn-sm" type="button" data-theme-set="auto" aria-pressed="false">Auto</button>
        <button class="btn btn-sm" type="button" data-theme-set="light" aria-pressed="false">Light</button>
        <button class="btn btn-sm" type="button" data-theme-set="dark" aria-pressed="true">Dark</button>
      </div>
    </nav>
  </div>
</header>

<main class="watch-wrap">
  <section class="hero">
    <h1>Watch the videos. <em>Real pixels, real runs.</em></h1>
    <p>Four cuts from two opencodepers videos, playing straight from the public release assets. Dark and light themes use the vendored Primer CSS. Every clip below is the finished MP4; nothing was re-cut for this page.</p>
  </section>

  <div class="flash flash-warn notice" role="status">
    <strong>Publishing status:</strong> YouTube and TikTok uploads are waiting because the channel Google account (<code>cudic.games@gmail.com</code>) is locked. The finished MP4s, thumbnails and YouTube listings are public here and as direct downloads. Step-by-step posting instructions for the accounts we do have are in the <a href="${PUBLISH_URL}">publish plan</a>.
  </div>

  ${VIDEOS.map(videoBlock).join("\n")}

  <section class="Box" id="files" aria-labelledby="files-title">
    <div class="Box-header">
      <h2 class="h3 mb-0" id="files-title">All public files</h2>
      <span class="Label">${assets.length} release assets · ${humanBytes(assets.reduce((s, a) => s + a.size, 0))}</span>
    </div>
    <div class="Box-body">
      <p class="text-small color-fg-muted">Direct links from the <a href="${RELEASE_URL}">${TAG} release</a> on <a href="${REPO_URL}">opencodepers/video-studio</a>. Each URL returns the exact file with its real byte size.</p>
      <div class="asset-table-wrap">
        <table class="asset-table">
          <thead><tr><th scope="col">File</th><th scope="col" class="text-right">Size</th><th scope="col">Kind</th></tr></thead>
          <tbody>
${filesRows}
          </tbody>
        </table>
      </div>
    </div>
  </section>

  <footer class="watch-footer">
    <p>Source, scenes and capture scripts: <a href="${REPO_URL}">github.com/opencodepers/video-studio</a>. Publish plan: <a href="${PUBLISH_URL}">PUBLISH.md</a>. Watch page: <a href="${WATCH_URL}">${WATCH_URL}</a>.</p>
    <p>Every claim on screen comes from a real capture or render of the named version. Velith proof scope: 18 theorems over Nat and List&lt;Nat&gt; only. Music is generated from scratch in-studio.</p>
  </footer>
</main>

<script>
  (function () {
    var KEY = "opencodepers-watch-theme";
    function apply(mode) {
      document.documentElement.setAttribute("data-color-mode", mode);
      var btns = document.querySelectorAll("[data-theme-set]");
      for (var i = 0; i < btns.length; i++) btns[i].setAttribute("aria-pressed", btns[i].getAttribute("data-theme-set") === mode ? "true" : "false");
    }
    function ready() {
      var btns = document.querySelectorAll("[data-theme-set]");
      for (var i = 0; i < btns.length; i++) {
        btns[i].addEventListener("click", function () {
          var mode = this.getAttribute("data-theme-set");
          try { localStorage.setItem(KEY, mode); } catch (e) {}
          apply(mode);
        });
      }
      var cur = document.documentElement.getAttribute("data-color-mode") || "dark";
      apply(cur);
    }
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", ready); else ready();
  })();
</script>
</body>
</html>
`;
writeText(path.join(ROOT, "watch.html"), html);
console.log("watch.html written:", fs.statSync(path.join(ROOT, "watch.html")).size, "bytes;", assets.length, "assets referenced");
