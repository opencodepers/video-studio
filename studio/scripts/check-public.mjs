// Public publishing check (needs network): real Chromium downloads every release asset and
// compares byte sizes with the local files; then opens the hosted watch page at 1440 px and
// 390 px, in dark and light themes, plays all four cuts from the public URLs, loads both
// thumbnails, opens the listing text, and looks for console errors, clipped text and overflow.
// Writes out/public-check.json; exit 1 on any failure.
import fs from "node:fs";
import path from "node:path";
import { OUT, readJSON, launchBrowser, writeJSON } from "./lib/studio.mjs";

const WATCH_URL = "https://opencodepers.github.io/studio/watch.html";
const RELEASE_BASE = "https://github.com/opencodepers/video-studio/releases/download/videos-2026-12-23";
const failures = [];
const fail = (m) => { failures.push(m); console.error("  FAIL " + m); };
const pass = (m) => console.log("  ok   " + m);
const check = (cond, msg) => (cond ? pass(msg) : fail(msg));

const assetLocal = {
  "velith-v0.66.0-horizontal-1080p.mp4": "video-1-velith/velith-v0.66.0-horizontal-1080p.mp4",
  "velith-v0.66.0-vertical-1080x1920.mp4": "video-1-velith/velith-v0.66.0-vertical-1080x1920.mp4",
  "velith-v0.66.0-thumbnail.png": "video-1-velith/thumbnail.png",
  "velith-v0.66.0-listing.horizontal.md": "video-1-velith/listing.horizontal.md",
  "velith-v0.66.0-listing.horizontal.json": "video-1-velith/listing.horizontal.json",
  "velith-v0.66.0-listing.vertical.md": "video-1-velith/listing.vertical.md",
  "velith-v0.66.0-listing.vertical.json": "video-1-velith/listing.vertical.json",
  "gouge-openember-horizontal-1080p.mp4": "video-2-3d-tools/gouge-openember-horizontal-1080p.mp4",
  "gouge-openember-vertical-1080x1920.mp4": "video-2-3d-tools/gouge-openember-vertical-1080x1920.mp4",
  "gouge-openember-thumbnail.png": "video-2-3d-tools/thumbnail.png",
  "gouge-openember-listing.horizontal.md": "video-2-3d-tools/listing.horizontal.md",
  "gouge-openember-listing.horizontal.json": "video-2-3d-tools/listing.horizontal.json",
  "gouge-openember-listing.vertical.md": "video-2-3d-tools/listing.vertical.md",
  "gouge-openember-listing.vertical.json": "video-2-3d-tools/listing.vertical.json",
};

const report = { checkedAt: new Date().toISOString(), watchUrl: WATCH_URL, releaseAssets: [], pages: [], failures };

console.log("\n[1] release assets in Chromium (download each URL, compare byte size)");
const browser = await launchBrowser();
try {
  const ctx = await browser.newContext({ acceptDownloads: true });
  for (const [name, rel] of Object.entries(assetLocal)) {
    const local = fs.statSync(path.join(OUT, rel)).size;
    const page = await ctx.newPage();
    const seen = [];
    page.on("response", (r) => {
      const u = r.url();
      if (/release-assets\.githubusercontent\.com|releases\/download/.test(u)) seen.push({ status: r.status(), len: +(r.headers()["content-length"] || 0), url: u });
    });
    let dl;
    try {
      const dlP = page.waitForEvent("download", { timeout: 90000 });
      await page.goto(`${RELEASE_BASE}/${name}`, { waitUntil: "commit", timeout: 90000 }).catch(() => {});
      dl = await dlP;
      const p = await dl.path();
      const size = fs.statSync(p).size;
      const final200 = seen.find((s) => s.status === 200 && s.len === local);
      const okName = dl.suggestedFilename() === name;
      const ok = size === local && okName && !!final200;
      report.releaseAssets.push({ name, localBytes: local, browserBytes: size, suggestedFilename: dl.suggestedFilename(), http200: !!final200, ok });
      check(ok, `${name}: ${size.toLocaleString("en-US")} bytes = local ${local.toLocaleString("en-US")}${okName ? "" : " (filename mismatch: " + dl.suggestedFilename() + ")"}${final200 ? "" : " (no HTTP 200 with matching content-length)"}`);
    } catch (e) {
      fail(`${name}: browser download failed: ${e.message}`);
      report.releaseAssets.push({ name, localBytes: local, error: e.message, ok: false });
    } finally {
      await page.close().catch(() => {});
    }
  }
  await ctx.close();

  console.log("\n[2] hosted watch page: 1440 px and 390 px, dark and light");
  const expected = [
    { cut: "video-1-h", dur: 76.5, w: 1920, h: 1080 },
    { cut: "video-1-v", dur: 79.0, w: 1080, h: 1920 },
    { cut: "video-2-h", dur: 52.5, w: 1920, h: 1080 },
    { cut: "video-2-v", dur: 53.5, w: 1080, h: 1920 },
  ];
  const titles = [
    readJSON(path.join(OUT, "video-1-velith/listing.horizontal.json")).title,
    readJSON(path.join(OUT, "video-1-velith/listing.vertical.json")).title,
    readJSON(path.join(OUT, "video-2-3d-tools/listing.horizontal.json")).title,
    readJSON(path.join(OUT, "video-2-3d-tools/listing.vertical.json")).title,
  ];
  const listingTexts = [
    "video-1-velith/listing.horizontal.md", "video-1-velith/listing.vertical.md",
    "video-2-3d-tools/listing.horizontal.md", "video-2-3d-tools/listing.vertical.md",
  ].map((rel) => fs.readFileSync(path.join(OUT, rel), "utf8"));

  for (const [w, h, label] of [[1440, 900, "1440"], [390, 844, "390"]]) {
    for (const mode of ["dark", "light"]) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
      const page = await ctx.newPage();
      const errs = [];
      page.on("pageerror", (e) => errs.push("pageerror: " + e.message));
      page.on("console", (m) => { if (m.type() === "error") errs.push("console: " + m.text()); });
      page.on("requestfailed", (r) => {
        const u = r.url();
        const err = r.failure()?.errorText || "";
        if (/release-assets|releases\/download/.test(u) && /ERR_ABORTED/.test(err)) return; // normal: media range fetch aborted after buffer
        errs.push("reqfail: " + u.slice(0, 100) + " " + err);
      });
      await page.goto(WATCH_URL, { waitUntil: "load", timeout: 60000 });
      // Force the theme explicitly (the page defaults to dark; saved state does not cross fresh contexts).
      await page.click(`[data-theme-set="${mode}"]`);
      await page.waitForTimeout(200);

      const vids = await page.evaluate(async (expected) => {
        const out = [];
        for (const exp of expected) {
          const v = document.querySelector(`video[data-cut="${exp.cut}"]`);
          if (!v) { out.push({ ...exp, error: "video element missing" }); continue; }
          if (v.readyState < 1) {
            await new Promise((res) => {
              const t = setTimeout(res, 30000);
              v.addEventListener("loadedmetadata", () => { clearTimeout(t); res(); }, { once: true });
              v.addEventListener("error", () => { clearTimeout(t); res(); }, { once: true });
            });
          }
          const o = { cut: exp.cut, expected: exp.dur, dur: Math.round(v.duration * 100) / 100, w: v.videoWidth, h: v.videoHeight, ready: v.readyState, error: v.error ? `${v.error.code}:${v.error.message}` : null };
          try {
            v.muted = true;
            v.currentTime = 0;
            await v.play();
            const t0 = performance.now();
            while (v.currentTime < 0.1 && performance.now() - t0 < 20000) await new Promise((r) => setTimeout(r, 100));
            const first = v.currentTime;
            await new Promise((r) => setTimeout(r, 700));
            let second = v.currentTime;
            if (second - first < 0.05 && !v.paused) { await new Promise((r) => setTimeout(r, 1500)); second = v.currentTime; }
            o.currentTime = Math.round(second * 100) / 100;
            o.advancedBy = Math.round((second - first) * 100) / 100;
            o.paused = v.paused;
            o.played = !v.paused && second > first + 0.05;
            v.pause();
          } catch (e) { o.playError = String(e); }
          out.push(o);
        }
        return out;
      }, expected);

      const allPlayed = vids.every((v) => !v.error && !v.playError && Math.abs(v.dur - v.expected) < 0.05 && v.w === expected.find((e) => e.cut === v.cut).w && v.h === expected.find((e) => e.cut === v.cut).h && v.played);
      check(allPlayed, `${label} ${mode}: all 4 cuts play from public URLs with real durations ` + vids.map((v) => `${v.cut}=${v.dur}s/${v.w}x${v.h} t=${v.currentTime}`).join(" "));

      // Open every details block so listing text and chapters are laid out and audited too.
      const audit = await page.evaluate(({ titles, listingTexts }) => {
        document.querySelectorAll("details").forEach((d) => { d.open = true; });
        const W = window.innerWidth;
        const de = document.documentElement;
        const out = { innerW: W, scrollW: de.scrollWidth, theme: de.getAttribute("data-color-mode"), bg: getComputedStyle(document.body).backgroundColor, imgs: [], videos: [], clipped: [], outside: [], wide: [], listings: [], detailsOpen: 0 };
        out.detailsOpen = document.querySelectorAll("details[open]").length;
        out.imgs = [...document.querySelectorAll("img.thumb-img")].map((i) => ({ ok: i.complete && i.naturalWidth > 0, w: i.naturalWidth, h: i.naturalHeight, shownW: Math.round(i.getBoundingClientRect().width) }));
        out.videos = [...document.querySelectorAll("video.watch-video")].map((v) => { const r = v.getBoundingClientRect(); return { cut: v.dataset.cut, w: Math.round(r.width), h: Math.round(r.height), left: Math.round(r.left), right: Math.round(r.right), ratio: +(r.width / r.height).toFixed(3) }; });
        const pres = [...document.querySelectorAll("pre.listing-text")];
        out.listings = pres.map((pre, i) => ({ index: i, hasTitle: pre.textContent.includes(titles[i]), exact: pre.textContent === listingTexts[i], sw: pre.scrollWidth, cw: pre.clientWidth, boxH: pre.parentElement.clientHeight, textH: pre.scrollHeight }));
        const isVis = (el) => { let e = el; while (e && e !== document.documentElement) { const cs = getComputedStyle(e); if (cs.display === "none" || cs.visibility === "hidden") return false; e = e.parentElement; } return true; };
        const walk = (el) => {
          if (!isVis(el)) return;
          const cs = getComputedStyle(el);
          const r = el.getBoundingClientRect();
          const direct = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join(" ").trim();
          if (r.width > W + 1 || r.right > W + 1 || r.left < -1) out.wide.push({ tag: el.tagName, cls: String(el.className).slice(0, 40), l: Math.round(r.left), r: Math.round(r.right) });
          if (direct && r.width > 0.5 && r.height > 0.5) {
            if (el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 8 && !/listing-text|listing-scroll/.test(el.className || "")) out.clipped.push({ txt: direct.slice(0, 40), cls: String(el.className).slice(0, 30), sw: el.scrollWidth, cw: el.clientWidth });
            if (r.left < -1 || r.right > W + 1) out.outside.push({ txt: direct.slice(0, 40), l: Math.round(r.left), r: Math.round(r.right) });
          }
          for (const c of el.children) walk(c);
        };
        walk(document.body);
        out.wide = out.wide.slice(0, 8); out.clipped = out.clipped.slice(0, 8); out.outside = out.outside.slice(0, 8);
        return out;
      }, { titles, listingTexts });

      await page.waitForTimeout(300);
      const imgsOk = audit.imgs.length === 2 && audit.imgs.every((i) => i.ok && i.w === 1280 && i.h === 720);
      check(imgsOk, `${label} ${mode}: both 1280x720 thumbnails load (shown ${audit.imgs.map((i) => i.shownW + "px").join(", ")})`);
      const listingsOk = audit.listings.length === 4 && audit.listings.every((l) => l.hasTitle && l.exact && l.sw <= l.cw + 2);
      check(listingsOk, `${label} ${mode}: all 4 listing texts present exactly, wrap inside their boxes, scroll vertically (${audit.listings.map((l) => `box ${l.boxH}px/text ${l.textH}px`).join(", ")})`);
      check(audit.scrollW <= audit.innerW && audit.wide.length === 0, `${label} ${mode}: no horizontal page overflow (scrollWidth ${audit.scrollW} <= ${audit.innerW}; wide elements: ${audit.wide.length})`);
      check(audit.clipped.length === 0 && audit.outside.length === 0, `${label} ${mode}: no clipped or off-screen text with all details open (clipped ${audit.clipped.length}, outside ${audit.outside.length})${audit.clipped.length ? " " + JSON.stringify(audit.clipped) : ""}${audit.outside.length ? " " + JSON.stringify(audit.outside) : ""}`);
      const verts = audit.videos.filter((v) => v.cut.endsWith("-v"));
      const horiz = audit.videos.filter((v) => v.cut.endsWith("-h"));
      const boxesOk = horiz.every((v) => Math.abs(v.ratio - 16 / 9) < 0.03 && v.left >= 0 && v.right <= audit.innerW) && verts.every((v) => Math.abs(v.ratio - 9 / 16) < 0.03 && v.left >= 0 && v.right <= audit.innerW && v.w >= 300 && v.h > v.w);
      check(boxesOk, `${label} ${mode}: video boxes fit the viewport (horizontal ${horiz.map((v) => v.w + "x" + v.h).join(",")}; vertical ${verts.map((v) => v.w + "x" + v.h + " at " + v.left + ".." + v.right).join(",")})`);
      const expectBg = mode === "dark" ? "rgb(13, 17, 23)" : "rgb(255, 255, 255)";
      check(audit.theme === mode && audit.bg === expectBg, `${label} ${mode}: theme applied (${audit.theme}, body background ${audit.bg})`);
      check(errs.length === 0, `${label} ${mode}: no console errors, page errors or failed requests${errs.length ? " — " + errs.join(" | ") : ""}`);

      report.pages.push({ label, mode, viewport: [w, h], videos: vids, theme: audit.theme, bodyBackground: audit.bg, thumbnails: audit.imgs, listings: audit.listings, videoBoxes: audit.videos, scrollWidth: audit.scrollW, innerWidth: audit.innerW, clipped: audit.clipped, outside: audit.outside, wide: audit.wide, errors: errs });
      await ctx.close();
    }
  }
} catch (e) {
  fail("public check crashed: " + (e.stack || e.message));
} finally {
  await browser.close();
}

report.failures = failures;
writeJSON(path.join(OUT, "public-check.json"), report);
console.log(`\n${failures.length === 0 ? "PUBLIC CHECK PASS" : "PUBLIC CHECK FAIL"}: ${failures.length} failure(s). Report: out/public-check.json`);
if (failures.length) process.exit(1);
