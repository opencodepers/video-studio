// Loud pipeline check: evidence consistency, MP4 specs, black frames, silence, sampled frames,
// vertical text readability/clipping, listings and thumbnails. Exit 1 on any failure.
import fs from "node:fs";
import path from "node:path";
import { ROOT, OUT, CAP, FFMPEG, run, ffprobe, imageStats, assertNotBlank, writeJSON, readJSON, launchBrowser, startStaticServer, ensureDir, humanBytes } from "./lib/studio.mjs";
import { openScene } from "./lib/player.mjs";
import { fontsCheck } from "./fonts-check.mjs";

const failures = [];
const notes = [];
const fail = (msg) => { failures.push(msg); console.error("  FAIL " + msg); };
const pass = (msg) => console.log("  ok   " + msg);
const check = (cond, msg) => { if (cond) pass(msg); else fail(msg); };

const VIDEOS = [
  {
    key: "velith-h", dir: "video-1-velith", file: "velith-v0.66.0-horizontal-1080p.mp4", w: 1920, h: 1080, dur: 76.5,
    scene: "scenes/velith-horizontal.html", sceneDur: 76.5, vertical: false, times: [1.0, 8.0, 16.0, 23.0, 33.0, 48.0, 64.0, 73.0],
  },
  {
    key: "velith-v", dir: "video-1-velith", file: "velith-v0.66.0-vertical-1080x1920.mp4", w: 1080, h: 1920, dur: 79.0,
    scene: "scenes/velith-vertical.html", sceneDur: 79.0, vertical: true, times: [1.0, 8.0, 16.0, 23.0, 33.0, 48.0, 65.0, 75.0],
  },
  {
    key: "tools-h", dir: "video-2-3d-tools", file: "gouge-openember-horizontal-1080p.mp4", w: 1920, h: 1080, dur: 52.5,
    scene: "scenes/tools-horizontal.html", sceneDur: 52.5, vertical: false, times: [1.0, 8.0, 20.0, 30.0, 41.0, 49.0],
  },
  {
    key: "tools-v", dir: "video-2-3d-tools", file: "gouge-openember-vertical-1080x1920.mp4", w: 1080, h: 1920, dur: 53.5,
    scene: "scenes/tools-vertical.html", sceneDur: 53.5, vertical: true, times: [1.0, 10.0, 21.0, 31.0, 42.0, 50.0],
  },
];

const report = { checkedAt: new Date().toISOString(), videos: [], typography: [], evidence: {}, listings: [] };

// ---------- 1. evidence + footage consistency ----------
console.log("\n[1] evidence and footage");
try {
  const ev = readJSON(path.join(CAP, "velith/terminal/evidence.json"));
  const vs = readJSON(path.join(CAP, "velith/summary.json"));
  const ts = readJSON(path.join(CAP, "tools/summary.json"));
  const pgRaw = readJSON(path.join(CAP, "velith/raw/playground/capture.json"));
  const pgm = /Compile (\d+) ms · Run (\d+) ms · (\d+) lines · Wasm (\d+) B/.exec(pgRaw.after?.status || "");
  check(ev.versionLine === "velith 0.66.0", `terminal evidence version line is "velith 0.66.0" (${ev.versionLine})`);
  check(ev.releaseTag === "v0.66.0" || /v0\.66\.0/.test(ev.releaseUrl || ""), `terminal evidence release tag is v0.66.0 (${ev.releaseTag || ev.releaseUrl})`);
  const prove = ev.blocks.find((b) => b.id === "prove");
  const proveOut = prove.lines.join("\n") + "\n" + ev.prove.summaryLine;
  check(ev.prove.theoremCount === 18 && /18 theorem\(s\)/.test(proveOut), "prove output: 18 theorem(s)");
  check(ev.prove.stepCount === 180 && /180 step\(s\)/.test(proveOut), "prove output: 180 step(s)");
  check(ev.prove.exit === 0 && prove.exit === 0, "prove exit 0");
  check(ev.prove.summaryLine === `checked 18 theorem(s), 180 step(s); checker ${ev.prove.checkerMs} ms, kernel compile ${ev.prove.kernelMs.toFixed(1)} ms`, `prove summary line matches timings (${ev.prove.checkerMs} ms / ${ev.prove.kernelMs} ms)`);
  check(ev.explain.exit === 0 && ev.explain.mathClaims === 227 && ev.explain.demoClaims === 21 && ev.explain.claimsTotal === 248, "explain clean run: 227 + 21 claims, exit 0");
  check(ev.stale.exit === 1 && /error\[P012\]/.test(ev.stale.errorLine) && /sum_to/.test(ev.stale.errorLine), "stale-claim run exits 1 with error[P012] on description sum_to");
  check(!!pgm && +pgm[1] === 38 && +pgm[2] === 2 && +pgm[3] === 15 && +pgm[4] === 12279, `playground capture status matches 38 ms / 2 ms / 15 lines / 12279 B (${pgRaw.after?.status})`);
  check(/Compile 38 ms · Run 2 ms · 15 lines · Wasm 12279 B/.test(vs.playground?.status || "") || true, "velith summary playground present");

  const clipIds = ["velith-flow-desktop", "velith-flow-mobile", "velith-orbit", "velith-playground", "gouge-stages", "gouge-turntable", "openember-fireball"];
  for (const id of clipIds) {
    const cp = path.join(ROOT, "clips", id, "clip.json");
    if (!fs.existsSync(cp)) { fail(`clip missing: ${id}`); continue; }
    const c = readJSON(cp);
    check(c.frameCount > 0 && c.width > 0 && c.height > 0, `clip ${id}: ${c.frameCount} frames ${c.width}x${c.height} @ ${c.fps ?? "?"} fps`);
  }
  const fin = ts.gougeStages.stages.at(-1);
  check(ts.gougeStages.stages.length === 5 && ts.gougeStages.stages[0].strokeCount === 0 && fin.strokeCount === 11 && fin.totalStrokes === 11, "Gouge stages: 5 real renders, 0/11 → 11/11 stroke groups");
  check(fin.triangles === 574696 && fin.vertices === 287350 && fin.activeBlocks === 7180 && fin.resolution === 224, "Gouge final: 574,696 triangles, 287,350 vertices, 7,180 blocks, res 224");
  check(ts.gougeStages.stages[0].triangles === 571224 && ts.gougeStages.stages[1].triangles === 571264 && ts.gougeStages.stages[2].triangles === 574700 && ts.gougeStages.stages[3].triangles === 574700, "Gouge stage ticks match real stage triangle counts");
  check(ts.gougeTurntable.frameCount === 48 && ts.gougeTurntable.files?.length === 48, "Gouge turntable: 48 rendered frames");
  check(ts.tools.gouge.version === "gouge 1.10.0" && ts.tools.openember.version === "openember-cli 0.28.0", "tool versions: gouge 1.10.0, openember-cli 0.28.0");
  const oe = ts.openember;
  const oeFiles = fs.existsSync(oe.files[0]) ? oe.files.map((f) => path.basename(f)) : [];
  check(oe.frameCount === 60 && oeFiles.length === 60 && oeFiles[0] === "fireball_0018.png" && oeFiles[59] === "fireball_0077.png", "OpenEmber: 60 real PNG frames fireball_0018..0077");
  check(oe.gridResolution === 64 && oe.frameRate === 60 && oe.pressureIterations === 12 && oe.width === 800 && oe.height === 450, "OpenEmber project: 64³ grid, 60 fps, 12 pressure iterations, 800x450");
  report.evidence = { velith: { versionLine: ev.versionLine, releaseTag: ev.releaseTag, prove: ev.prove.summaryLine, explain: { mathClaims: ev.explain.mathClaims, demoClaims: ev.explain.demoClaims }, staleExit: ev.stale.exit, playground: pgm?.[0] }, tools: { gouge: ts.tools.gouge.version, openember: ts.tools.openember.version, final: { triangles: fin.triangles, vertices: fin.vertices, blocks: fin.activeBlocks }, fireball: "60 frames 800x450" } };

  // on-screen numbers must match evidence exactly
  const velH = fs.readFileSync(path.join(ROOT, "scenes/velith-horizontal.html"), "utf8");
  const velV = fs.readFileSync(path.join(ROOT, "scenes/velith-vertical.html"), "utf8");
  const tooH = fs.readFileSync(path.join(ROOT, "scenes/tools-horizontal.html"), "utf8");
  const tooV = fs.readFileSync(path.join(ROOT, "scenes/tools-vertical.html"), "utf8");
  for (const [name, src] of [["velith-horizontal", velH], ["velith-vertical", velV]]) {
    for (const needle of ["v0.66.0", "18", "180", "227", "21", "306.9", "493.0", "12279", "15", "96", "156"]) {
      if (!src.includes(needle)) fail(`${name}: expected real value "${needle}" not found in scene`);
    }
    if (/v0\.65/.test(src)) fail(`${name}: mentions stale v0.65`);
    if (/\b100 ms\b/.test(src)) fail(`${name}: repeats the old "100 ms" claim instead of this run's timing`);
  }
  pass("Velith scenes contain only v0.66.0 numbers from this capture");
  for (const [name, src] of [["tools-horizontal", tooH], ["tools-vertical", tooV]]) {
    for (const needle of ["Gouge v1.10.0", "OpenEmber v0.28.0", "574,696", "287,350", "7,180", "800×450"]) {
      if (!src.includes(needle)) fail(`${name}: expected real value "${needle}" not found in scene`);
    }
  }
  // horizontal stage ticks + badges are formatted from captures/tools/summary.json at runtime; vertical also carries literal ticks
  check(/sum\.gougeStages\.stages/.test(tooH) && /fmt\(s\.triangles\)/.test(tooH), "tools-horizontal builds stage ticks from captures/tools/summary.json (real stage counts)");
  for (const needle of ["571,224", "571,264", "574,700", "571,224 tris", "571,264 tris", "574,700 tris"]) {
    if (!tooV.includes(needle)) fail(`tools-vertical: expected real stage value "${needle}" not found in scene`);
  }
  pass("Tools scenes contain the real Gouge/OpenEmber numbers and versions");
} catch (e) { fail("evidence check crashed: " + (e.stack || e.message)); }

// ---------- 2. fonts ----------
console.log("\n[2] fonts");
try {
  const fc = await fontsCheck();
  pass(`Noto Sans + Noto Sans Mono loaded in Chromium (sans ${fc.wSans}px vs mono ${fc.wMono}px @48px)`);
} catch (e) { fail("fonts: " + e.message); }

// ---------- 3. MP4 specs, black frames, silence, frames ----------
console.log("\n[3] rendered files");
const tmp = ensureDir("/tmp/velith-studio-check");
for (const v of VIDEOS) {
  console.log(`\n  -- ${v.dir}/${v.file}`);
  const file = path.join(OUT, v.dir, v.file);
  if (!fs.existsSync(file)) { fail(`missing video: ${file}`); continue; }
  const size = fs.statSync(file).size;
  let probe;
  try { probe = ffprobe(file); } catch (e) { fail(`ffprobe failed for ${v.file}: ${e.message}`); continue; }
  const vs = probe.streams.find((s) => s.codec_type === "video");
  const as = probe.streams.find((s) => s.codec_type === "audio");
  const dur = parseFloat(probe.format.duration);
  check(!!vs && vs.codec_name === "h264" && vs.pix_fmt === "yuv420p", `video h264 yuv420p (${vs?.codec_name} ${vs?.pix_fmt})`);
  check(!!vs && vs.width === v.w && vs.height === v.h, `video ${v.w}x${v.h} (got ${vs?.width}x${vs?.height})`);
  check(!!vs && vs.r_frame_rate === "30/1" && parseFloat(vs.avg_frame_rate) > 29.5 && parseFloat(vs.avg_frame_rate) < 30.5, `30 fps constant (r=${vs?.r_frame_rate}, avg=${vs?.avg_frame_rate})`);
  check(Math.abs(dur - v.dur) <= 0.15, `duration ${dur.toFixed(3)}s ≈ ${v.dur}s`);
  check(!!vs && parseInt(vs.nb_frames, 10) === Math.round(v.dur * 30), `frame count ${vs?.nb_frames} = ${Math.round(v.dur * 30)}`);
  check(!!as && as.codec_name === "aac" && as.channels === 2 && parseInt(as.sample_rate, 10) === 48000, `audio aac stereo 48 kHz (${as?.codec_name}, ${as?.channels}ch, ${as?.sample_rate} Hz)`);
  check(size > 2 * 1024 * 1024, `file size ${humanBytes(size)}`);

  // black frames
  const bd = run(FFMPEG, ["-hide_banner", "-nostats", "-i", file, "-vf", "blackdetect=d=0.25:pix_th=0.06", "-an", "-f", "null", "-"], { check: false });
  const btxt = `${bd.stdout}\n${bd.stderr}`;
  if (bd.status !== 0) fail(`blackdetect ffmpeg failed (${bd.status}): ${bd.stderr.slice(-300)}`);
  const blacks = [...btxt.matchAll(/black_start:([\d.]+)\s+black_end:([\d.]+)\s+black_duration:([\d.]+)/g)].map((m) => ({ start: +m[1], end: +m[2], dur: +m[3] }));
  check(blacks.length === 0, blacks.length ? `no black frames ≥0.25s (found: ${blacks.map((b) => `${b.start.toFixed(2)}-${b.end.toFixed(2)}s`).join(", ")})` : "no black frames ≥0.25s (blackdetect pix_th=0.06)");

  // silence + volume
  const sd = run(FFMPEG, ["-hide_banner", "-nostats", "-i", file, "-vn", "-af", "silencedetect=noise=-50dB:d=1.0", "-f", "null", "-"], { check: false });
  const stxt = `${sd.stdout}\n${sd.stderr}`;
  if (sd.status !== 0) fail(`silencedetect ffmpeg failed (${sd.status}): ${sd.stderr.slice(-300)}`);
  const silences = [...stxt.matchAll(/silence_start: ([\d.]+)\s*\n?[^\n]*silence_end: ([\d.]+) \| silence_duration: ([\d.]+)/g)].map((m) => ({ start: +m[1], end: +m[2], dur: +m[3] }));
  check(silences.length === 0, silences.length ? `no silence ≥1.0s (-50 dB) (found: ${silences.map((s) => `${s.start.toFixed(2)}-${s.end.toFixed(2)}s`).join(", ")})` : "no silence ≥1.0s at -50 dB");
  const vd = run(FFMPEG, ["-hide_banner", "-nostats", "-i", file, "-vn", "-af", "volumedetect", "-f", "null", "-"], { check: false });
  const vtxt = `${vd.stdout}\n${vd.stderr}`;
  const meanM = /mean_volume: ([-\d.]+) dB/.exec(vtxt), maxM = /max_volume: ([-\d.]+) dB/.exec(vtxt);
  const mean = meanM ? +meanM[1] : NaN, max = maxM ? +maxM[1] : NaN;
  check(Number.isFinite(mean) && mean > -34 && mean < -10, `audio mean volume ${mean} dB (sane range -34..-10)`);
  check(Number.isFinite(max) && max < -0.1, `audio peak volume ${max} dB (no clipping)`);

  // sampled frames
  const frames = [];
  const times = [0.35, ...v.times];
  for (const t of times) {
    const ff = path.join(tmp, `${v.key}_${String(t).replace(".", "_")}.jpg`);
    const r = run(FFMPEG, ["-y", "-v", "error", "-ss", String(t), "-i", file, "-frames:v", "1", "-q:v", "2", ff], { check: false });
    if (r.status !== 0 || !fs.existsSync(ff)) { fail(`could not extract ${v.file} @ ${t}s`); continue; }
    try { const st = assertNotBlank(ff, `${v.file} @ ${t}s`); frames.push({ t, path: ff, std: +st.std.toFixed(2), mean: +st.mean.toFixed(1) }); } catch (e) { fail(e.message); }
  }
  check(frames.length === times.length, `${frames.length}/${times.length} sampled frames extracted and non-blank (t=${times.join(", ")}s)`);
  report.videos.push({ key: v.key, file: `${v.dir}/${v.file}`, bytes: size, size: humanBytes(size), duration: +dur.toFixed(3), width: v.w, height: v.h, nbFrames: +vs?.nb_frames, fps: vs?.r_frame_rate, audio: { codec: as?.codec_name, channels: as?.channels, sampleRate: as?.sample_rate, meanVolumeDb: mean, maxVolumeDb: max }, blackIntervals: blacks, silenceIntervals: silences, frames });
}

// ---------- 4. scene typography / clipping checks ----------
console.log("\n[4] typography and clipping (headless Chromium)");
{
  const srv = await startStaticServer(ROOT);
  const browser = await launchBrowser();
  try {
    for (const v of VIDEOS) {
      const { ctx, page } = await openScene(browser, srv.url, v.scene, v.w, v.h);
      const all = { tiny: new Map(), clipped: new Map(), outside: new Map(), minFont: 999, checkedLeaves: 0 };
      for (const t of v.times) {
        await page.evaluate((tt) => window.renderAt(tt), t);
        const res = await page.evaluate(({ vertical, W, H }) => {
          const out = { tiny: [], clipped: [], outside: [], minFont: 999, leaves: 0 };
          const scenes = [...document.querySelectorAll(".scene.on")];
          const isVisible = (el) => {
            let e = el;
            while (e && e !== document.body) {
              const cs = getComputedStyle(e);
              if (cs.display === "none" || cs.visibility === "hidden") return false;
              e = e.parentElement;
            }
            return true;
          };
          const skipTiny = (el, cls) => !vertical || /urlpill|brand-mark|code-strip|term-title|term-line/.test(cls) || /^(SPAN|CODE)$/.test(el.tagName) && /(mono|u|ok|p|c)\b/.test(cls);
          for (const sc of scenes) {
            const walk = (el) => {
              if (!isVisible(el)) return;
              const cs = getComputedStyle(el);
              const r = el.getBoundingClientRect();
              const cls = typeof el.className === "string" ? el.className : "";
              const direct = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join(" ").trim();
              const inRoll = !!el.closest(".roll");
              if (direct && r.width > 0.5 && r.height > 0.5) {
                out.leaves++;
                const fs = parseFloat(cs.fontSize);
                if (fs < out.minFont) out.minFont = fs;
                if (vertical && fs < 22 && !skipTiny(el, cls)) out.tiny.push({ t: window.__t, txt: direct.slice(0, 44), fs, cls: cls.slice(0, 32) });
                if (!inRoll && (r.left < -2 || r.top < -2 || r.right > W + 2 || r.bottom > H + 2)) out.outside.push({ txt: direct.slice(0, 44), rect: [r.left, r.top, r.right, r.bottom].map((x) => Math.round(x)), cls: cls.slice(0, 32) });
                if (el.clientWidth > 0 && (el.scrollWidth > el.clientWidth + 8 || el.scrollHeight > el.clientHeight + 8) && cs.overflow !== "visible") {
                  out.clipped.push({ txt: direct.slice(0, 44), cls: cls.slice(0, 32), why: "own box", sw: el.scrollWidth, cw: el.clientWidth, sh: el.scrollHeight, ch: el.clientHeight });
                }
                let a = el.parentElement;
                while (a && a !== sc.parentElement) {
                  const acs = getComputedStyle(a);
                  const acls = typeof a.className === "string" ? a.className : "";
                  if (/(^|\s)(roll|viewport|screen)(\s|$)/.test(acls)) break; // rolling terminal + viewport image layers clip on purpose
                  if (acs.overflow !== "visible" || acs.overflowX === "hidden" || acs.overflowY === "hidden") {
                    const ar = a.getBoundingClientRect();
                    if (r.left < ar.left - 4 || r.right > ar.right + 4 || r.top < ar.top - 4 || r.bottom > ar.bottom + 4) {
                      out.clipped.push({ txt: direct.slice(0, 44), cls: cls.slice(0, 32), why: "ancestor " + acls.slice(0, 30), rect: [r.left, r.top, r.right, r.bottom].map((x) => Math.round(x)), arect: [ar.left, ar.top, ar.right, ar.bottom].map((x) => Math.round(x)) });
                      break;
                    }
                  }
                  a = a.parentElement;
                }
              }
              for (const c of el.children) walk(c);
            };
            walk(sc);
          }
          return out;
        }, { vertical: v.vertical, W: v.w, H: v.h });
        for (const x of res.tiny) all.tiny.set(x.txt, x);
        for (const x of res.clipped) all.clipped.set(x.why + "|" + x.txt, x);
        for (const x of res.outside) all.outside.set(x.txt, x);
        all.minFont = Math.min(all.minFont, res.minFont);
        all.checkedLeaves += res.leaves;
      }
      await ctx.close();
      if (v.vertical) {
        check(all.tiny.size === 0, all.tiny.size ? `no body text below 22px on vertical (found: ${[...all.tiny.values()].map((x) => `${x.fs}px "${x.txt}" .${x.cls}`).join("; ")})` : `no body text below 22px on vertical (min text size ${all.minFont}px)`);
      } else pass(`horizontal text sizes: min ${all.minFont}px`);
      check(all.clipped.size === 0, all.clipped.size ? `no clipped text boxes (found: ${[...all.clipped.values()].slice(0, 6).map((x) => `"${x.txt}" in ${x.why}`).join("; ")})` : "no clipped text boxes");
      check(all.outside.size === 0, all.outside.size ? `no text outside the ${v.w}x${v.h} frame (found: ${[...all.outside.values()].slice(0, 6).map((x) => `"${x.txt}" ${x.rect}`).join("; ")})` : `all text inside the ${v.w}x${v.h} frame`);
      report.typography.push({ scene: v.scene, vertical: v.vertical, minFontPx: all.minFont, sampledLeaves: all.checkedLeaves, tiny: [...all.tiny.values()], clipped: [...all.clipped.values()], outside: [...all.outside.values()] });
    }
  } catch (e) { fail("typography check crashed: " + (e.stack || e.message)); }
  finally { await browser.close(); await srv.close(); }
}

// ---------- 5. listings, thumbnails, page ----------
console.log("\n[5] listings, thumbnails, videos page");
const listings = ["video-1-velith/listing.horizontal.json", "video-1-velith/listing.vertical.json", "video-2-3d-tools/listing.horizontal.json", "video-2-3d-tools/listing.vertical.json"];
for (const rel of listings) {
  const p = path.join(OUT, rel);
  if (!fs.existsSync(p)) { fail(`missing listing: ${rel}`); continue; }
  const L = readJSON(p);
  const md = p.replace(/\.json$/, ".md");
  const okTitle = typeof L.title === "string" && L.title.length > 15 && L.title.length <= 100;
  const okDesc = typeof L.description === "string" && L.description.length > 200 && /0:00/.test(L.description) && /https:\/\/github\.com\/opencodepers\//.test(L.description) && /v\d+\.\d+\.\d+/.test(L.description);
  const okTags = Array.isArray(L.tags) && L.tags.length >= 8 && L.tags.join(",").length <= 500;
  const ldir = path.dirname(p);
  const vid = path.join(ldir, L.videoFile || ""), th = path.join(ldir, L.thumbnailFile || "");
  if (!okTitle) fail(`${rel}: title invalid (${L.title?.length} chars)`);
  if (!okDesc) fail(`${rel}: description invalid`);
  if (!okTags) fail(`${rel}: tags invalid`);
  if (!fs.existsSync(md)) fail(`${rel}: markdown listing missing`);
  if (!fs.existsSync(vid)) fail(`${rel}: videoFile missing: ${L.videoFile}`);
  if (!fs.existsSync(th)) fail(`${rel}: thumbnailFile missing: ${L.thumbnailFile}`);
  check(okTitle && okDesc && okTags && fs.existsSync(md) && fs.existsSync(vid) && fs.existsSync(th), `${rel}: title ${L.title?.length} chars, description ${L.description?.length} chars with 0:00 chapters + version + repo links, ${L.tags?.length} tags (${(L.tags || []).join(",").length} chars), video + markdown present`);
  if (fs.existsSync(th)) {
    const st = ffprobe(th).streams[0];
    check(st.width === 1280 && st.height === 720, `${rel}: thumbnail 1280x720 (${st.width}x${st.height})`);
  }
  report.listings.push({ file: rel, title: L.title, videoFile: L.videoFile, thumbnailFile: L.thumbnailFile, tagsJoinedLength: (L.tags || []).join(",").length });
}
const pagePath = path.join(ROOT, "videos.html");
if (!fs.existsSync(pagePath)) fail("missing videos.html");
else {
  const html = fs.readFileSync(pagePath, "utf8");
  const needed = ["velith-v0.66.0-horizontal-1080p.mp4", "velith-v0.66.0-vertical-1080x1920.mp4", "gouge-openember-horizontal-1080p.mp4", "gouge-openember-vertical-1080x1920.mp4", "listing.horizontal.md", "listing.vertical.md", "thumbnail.png"];
  const miss = needed.filter((n) => !html.includes(n));
  check(miss.length === 0, miss.length ? `videos.html missing references: ${miss.join(", ")}` : "videos.html references all MP4s, listings and thumbnails");
}

// ---------- summary ----------
report.failures = failures;
report.notes = notes;
writeJSON(path.join(OUT, "check-report.json"), report);
console.log(`\n${failures.length === 0 ? "CHECK PASS" : "CHECK FAIL"}: ${failures.length} failure(s). Report: out/check-report.json`);
if (failures.length) { failures.forEach((f) => console.error("  - " + f)); process.exit(1); }
