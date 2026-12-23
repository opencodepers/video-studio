#!/usr/bin/env node
// Captures real Velith footage from the live site and the real release-tarball CLI.
// Usage: node scripts/capture-velith.mjs [--only flow-desktop|flow-mobile|orbit|playground|proofs|terminal]
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import {
  ROOT, CAP, CLIPS, ensureDir, readJSON, writeJSON, writeText, run, runtimeEnv, launchBrowser,
  startStaticServer, normalizeScreencastClip, assertNotBlank, dateStamp, stripAnsi, firstExisting, HOME,
} from "./lib/studio.mjs";

const args = process.argv.slice(2);
const onlyIdx = args.indexOf("--only");
const only = onlyIdx >= 0 ? args[onlyIdx + 1] : null;
const want = (name) => !only || only === name;
const VERSION = "0.66.0";
const RELEASE = path.join(ROOT, `vendor/velith-release/velith-v${VERSION}`);
const RAW = path.join(CAP, "velith/raw");
const SITE = "https://opencodepers.github.io/velith";
const FPS = 30;

function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

async function startScreencast(context, page, outDir, meta = {}) {
  ensureDir(outDir);
  for (const f of fs.readdirSync(outDir)) if (/^f_\d+\.(png|jpg)$/.test(f)) fs.unlinkSync(path.join(outDir, f));
  const cdp = await context.newCDPSession(page);
  const frames = [];
  let firstWall = null;
  let firstDims = null;
  const client = { frames, get firstWall() { return firstWall; }, get firstDims() { return firstDims; }, markStart() { startWall = Date.now(); } };
  let startWall = Date.now();
  cdp.on("Page.screencastFrame", async (ev) => {
    if (firstWall === null) { firstWall = Date.now(); firstDims = { w: ev.metadata.deviceWidth, h: ev.metadata.deviceHeight }; }
    const i = frames.length;
    const file = `f_${String(i).padStart(5, "0")}.jpg`;
    fs.writeFileSync(path.join(outDir, file), Buffer.from(ev.data, "base64"));
    frames.push({ file, ts: ev.metadata.timestamp, wallMs: Date.now() - firstWall });
    try { await cdp.send("Page.screencastFrameAck", { sessionId: ev.sessionId }); } catch {}
  });
  await cdp.send("Page.enable");
  startWall = Date.now();
  await cdp.send("Page.startScreencast", { format: "jpeg", quality: 90, everyNthFrame: 1 });
  return {
    client,
    marker(x, y, tap = false) { return { t: +((Date.now() - (firstWall ?? startWall)) / 1000).toFixed(3), x: Math.round(x), y: Math.round(y), tap }; },
    async stop(extra = {}) {
      await sleep(250);
      await cdp.send("Page.stopScreencast").catch(() => {});
      await cdp.detach().catch(() => {});
      if (frames.length < 6) throw new Error(`screencast ${outDir} captured only ${frames.length} frames`);
      const tsMin = Math.min(...frames.map((f) => f.ts));
      // Normalise ts so it starts at the first captured frame.
      const t0 = frames[0].ts;
      const norm = frames.map((f) => ({ file: f.file, ts: +(f.ts - t0).toFixed(6), wallMs: f.wallMs }));
      const span = norm[norm.length - 1].ts - norm[0].ts;
      const pointer = extra.pointer || meta.pointer || [];
      const out = {
        url: meta.url || page.url(), viewport: meta.viewport || page.viewportSize(), dpr: meta.dpr || 1,
        startedAt: new Date().toISOString(), capturedAt: dateStamp(), span: +span.toFixed(3),
        rawFps: +((norm.length / Math.max(0.001, span)).toFixed(2)), frameCount: norm.length,
        frames: norm, ...extra, pointer,
      };
      writeJSON(path.join(outDir, "capture.json"), out);
      writeJSON(path.join(outDir, "pointer.json"), pointer);
      // sample frames for blankness
      for (const i of [1, Math.floor(norm.length / 2), norm.length - 2]) assertNotBlank(path.join(outDir, norm[Math.max(0, i)].file), `${path.basename(outDir)} frame ${i}`);
      return out;
    },
  };
}

async function realMove(page, from, to, ms, track, opts = {}) {
  const steps = Math.max(2, Math.round(ms / 24));
  for (let i = 1; i <= steps; i++) {
    const k = i / steps;
    const e = k * k * (3 - 2 * k);
    const x = from[0] + (to[0] - from[0]) * e, y = from[1] + (to[1] - from[1]) * e;
    await page.mouse.move(x, y);
    track.push(opts.marker(x, y));
    await sleep(ms / steps);
  }
}
async function realClick(page, x, y, track, marker, tapMs = 110) {
  await page.mouse.move(x, y);
  track.push(marker(x, y));
  await page.mouse.down();
  track.push(marker(x, y, true));
  await sleep(tapMs);
  await page.mouse.up();
  await sleep(120);
  track.push(marker(x, y));
}

// ---------- flow / desktop ----------
async function captureFlowDesktop(browser) {
  const outDir = path.join(RAW, "flow-desktop");
  ensureDir(outDir);
  const VW = 1440, VH = 810;
  const ctx = await browser.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const consoleErrors = [];
  page.on("pageerror", (e) => consoleErrors.push(String(e)));
  await page.goto(`${SITE}/flow.html`, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForTimeout(4200);
  await page.waitForFunction(() => /TICKS\s+\d+/.test(document.body.innerText), null, { timeout: 15000 });
  const before = await page.evaluate(() => {
    const c = document.getElementById("flow-canvas"); const r = c.getBoundingClientRect();
    return { readout: (document.querySelector(".flow-stage")?.innerText || "").replace(/\s+/g, " ").trim(),
      canvas: { x: r.x, y: r.y, w: r.width, h: r.height, bw: c.width, bh: c.height }, title: document.title,
      card: (document.querySelector(".tool-card")?.innerText || "").replace(/\s+/g, " ").slice(0, 180) };
  });
  const box = before.canvas;
  const cx = box.x + box.w * 0.5, cy = box.y + box.h * 0.5;
  const track = [];
  await page.mouse.move(cx - 180, cy - 60);
  const sc = await startScreencast(ctx, page, outDir, { url: page.url(), viewport: { width: VW, height: VH }, dpr: 1 });
  const m = (x, y, tap = false) => sc.marker(x, y, tap);
  const t0 = Date.now();
  const loopFor = async (startSec, endSec) => {
    while (Date.now() - t0 < endSec * 1000) {
      const tt = (Date.now() - t0) / 1000;
      const a = (tt - startSec) * 2.15;
      const down = tt >= 2.8 && tt < 4.7;
      const x = cx + Math.cos(a) * box.w * 0.30 + Math.sin(a * 0.6) * 22;
      const y = cy + Math.sin(a * 1.28) * box.h * 0.31;
      await page.mouse.move(x, y);
      track.push(m(x, y, down));
      await sleep(24);
    }
  };
  if (Date.now() - t0 < 2800) { await loopFor(0, 2.8); }
  await page.mouse.down();
  await loopFor(2.8, 4.7);
  await page.mouse.up();
  await loopFor(4.7, 9.0);
  const during = await page.evaluate(() => ({
    readout: (document.querySelector(".flow-stage")?.innerText || "").replace(/\s+/g, " ").trim(),
    card: (document.querySelector(".tool-card")?.innerText || "").replace(/\s+/g, " ").slice(0, 320),
  }));
  await page.screenshot({ path: path.join(outDir, "final.png") });
  const cap = await sc.stop({ pointer: track, pageInfo: before, during, consoleErrors });
  await ctx.close();
  console.log(`flow-desktop: ${cap.frameCount} frames, ${cap.span}s, ${cap.rawFps} fps raw; readout: ${JSON.stringify(before.readout)} -> ${JSON.stringify(during.readout)}`);
  return cap;
}

// ---------- flow / 390 px mobile ----------
async function captureFlowMobile(browser) {
  const outDir = path.join(RAW, "flow-mobile");
  ensureDir(outDir);
  const VW = 390, VH = 844;
  const ctx = await browser.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await page.goto(`${SITE}/flow.html`, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForTimeout(4200);
  await page.waitForFunction(() => /TICKS\s+\d+/.test(document.body.innerText), null, { timeout: 15000 });
  await page.evaluate(() => window.scrollTo(0, 300));
  await page.waitForTimeout(700);
  const info = await page.evaluate(() => {
    const c = document.getElementById("flow-canvas"); const r = c.getBoundingClientRect();
    return { canvas: { x: r.x, y: r.y, w: r.width, h: r.height, bw: c.width, bh: c.height }, scrollY: window.scrollY,
      readout: (document.querySelector(".flow-stage")?.innerText || "").replace(/\s+/g, " ").trim() };
  });
  const box = info.canvas;
  const track = [];
  const cx = box.x + box.w * 0.5, cy = box.y + box.h * 0.5;
  await page.mouse.move(cx - 60, cy - 40);
  const sc = await startScreencast(ctx, page, outDir, { url: page.url(), viewport: { width: VW, height: VH }, dpr: 2 });
  const m = (x, y, tap = false) => sc.marker(x, y, tap);
  const t0 = Date.now();
  while (Date.now() - t0 < 7000) {
    const tt = (Date.now() - t0) / 1000;
    const a = tt * 2.0;
    const down = tt >= 2.4 && tt < 4.4;
    const x = cx + Math.cos(a) * box.w * 0.33 + Math.sin(a * 0.7) * 16;
    const y = cy + Math.sin(a * 1.32) * box.h * 0.28;
    await page.mouse.move(x, y);
    track.push(m(x, y, down));
    await sleep(24);
  }
  const during = await page.evaluate(() => ({
    readout: (document.querySelector(".flow-stage")?.innerText || "").replace(/\s+/g, " ").trim(),
    card: (document.querySelector(".tool-card")?.innerText || "").replace(/\s+/g, " ").slice(0, 280),
  }));
  await page.screenshot({ path: path.join(outDir, "final.png") });
  const cap = await sc.stop({ pointer: track, pageInfo: info, during });
  await ctx.close();
  console.log(`flow-mobile: ${cap.frameCount} frames, ${cap.span}s, ${cap.rawFps} fps raw; readout: ${JSON.stringify(during.readout)}`);
  return cap;
}

// ---------- orbit wireframe (new in the live v0.66 site) ----------
async function captureOrbit(browser) {
  const outDir = path.join(RAW, "orbit");
  ensureDir(outDir);
  const VW = 1440, VH = 810;
  const ctx = await browser.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.goto(`${SITE}/orbit.html`, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForTimeout(4000);
  await page.waitForFunction(() => /YAW\s+\d+/.test(document.body.innerText), null, { timeout: 15000 });
  const before = await page.evaluate(() => {
    const c = document.getElementById("orbit-canvas") || document.querySelector("canvas");
    const r = c.getBoundingClientRect();
    let stage = c.parentElement; for (let i = 0; i < 4 && stage && !/FRAME/.test(stage.innerText || ""); i++) stage = stage.parentElement;
    return { readout: (stage?.innerText || "").replace(/\s+/g, " ").trim().slice(0, 80),
      canvas: { x: r.x, y: r.y, w: r.width, h: r.height, bw: c.width, bh: c.height }, title: document.title,
      card: (document.querySelector(".tool-card")?.innerText || "").replace(/\s+/g, " ").slice(0, 260) };
  });
  const box = before.canvas;
  const cx = box.x + box.w * 0.5, cy = box.y + box.h * 0.5;
  const track = [];
  await page.mouse.move(cx - 120, cy - 40);
  const sc = await startScreencast(ctx, page, outDir, { url: page.url(), viewport: { width: VW, height: VH }, dpr: 1 });
  const m = (x, y, tap = false) => sc.marker(x, y, tap);
  const t0 = Date.now();
  while (Date.now() - t0 < 5600) {
    const tt = (Date.now() - t0) / 1000;
    const x = cx + Math.cos(tt * 1.75) * box.w * 0.30;
    const y = cy + Math.sin(tt * 2.15) * box.h * 0.30;
    await page.mouse.move(x, y); track.push(m(x, y)); await sleep(24);
  }
  const during = await page.evaluate(() => {
    const c = document.getElementById("orbit-canvas") || document.querySelector("canvas");
    let stage = c.parentElement; for (let i = 0; i < 4 && stage && !/FRAME/.test(stage.innerText || ""); i++) stage = stage.parentElement;
    return { readout: (stage?.innerText || "").replace(/\s+/g, " ").trim().slice(0, 80),
      card: (document.querySelector(".tool-card")?.innerText || "").replace(/\s+/g, " ").slice(0, 360) };
  });
  await page.screenshot({ path: path.join(outDir, "final.png") });
  const cap = await sc.stop({ pointer: track, pageInfo: before, during });
  await ctx.close();
  console.log(`orbit: ${cap.frameCount} frames, ${cap.span}s, ${cap.rawFps} fps raw; readout: ${JSON.stringify(during.readout)}`);
  return cap;
}

// ---------- playground ----------
async function capturePlayground(browser) {
  const outDir = path.join(RAW, "playground");
  ensureDir(outDir);
  const VW = 1920, VH = 1080;
  const ctx = await browser.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.goto(`${SITE}/playground.html`, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForTimeout(4200);
  const boxOf = async (sel) => page.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, width: r.width, height: r.height }; }, sel);
  const exampleBtn = page.getByRole("button", { name: "Map and Set" });
  // Put the example row in the middle of the viewport first (a real scroll before recording).
  await exampleBtn.evaluate((el) => { const r = el.getBoundingClientRect(); window.scrollBy(0, r.top - 330); });
  await page.waitForTimeout(500);
  const exBox = await exampleBtn.boundingBox();
  const initial = await page.evaluate(() => ({ title: document.title, scrollY: window.scrollY, sourceHead: document.getElementById("pg-source").value.slice(0, 120), output: document.getElementById("pg-output").innerText }));
  const track = [];
  await page.mouse.move(exBox.x - 70, exBox.y - 24);
  const sc = await startScreencast(ctx, page, outDir, { url: page.url(), viewport: { width: VW, height: VH }, dpr: 1 });
  const m = (x, y, tap = false) => sc.marker(x, y, tap);
  const t0 = Date.now();
  track.push(m(exBox.x - 70, exBox.y - 24));
  await realMove(page, [exBox.x - 70, exBox.y - 24], [exBox.x + exBox.width / 2, exBox.y + exBox.height / 2], 650, track, { marker: m });
  await realClick(page, exBox.x + exBox.width / 2, exBox.y + exBox.height / 2, track, m);
  await page.waitForFunction(() => document.getElementById("pg-source").value.includes("WordKey"), null, { timeout: 5000 });
  await sleep(800);
  // Scroll with the wheel to bring Run into view, as a viewer would.
  let runBox = await boxOf("#pg-run");
  const scrolledNow = await page.evaluate(() => window.scrollY);
  const delta = Math.round((runBox.y + scrolledNow) - (VH - 70));
  if (delta > 4) {
    for (let k = 0; k < 3; k++) { await page.mouse.wheel(0, Math.round(delta / 3)); await sleep(140); }
    await sleep(450);
  }
  runBox = await boxOf("#pg-run");
  const srcBox = await boxOf("#pg-source");
  // move pointer down to Run, click it
  await realMove(page, [exBox.x + exBox.width / 2, exBox.y + exBox.height / 2], [runBox.x + runBox.width / 2, runBox.y + runBox.height / 2], 700, track, { marker: m });
  const clickRunAt = +((Date.now() - sc.client.firstWall) / 1000).toFixed(3);
  await realClick(page, runBox.x + runBox.width / 2, runBox.y + runBox.height / 2, track, m);
  await page.waitForFunction(() => /Compile \d+ ms/.test(document.getElementById("pg-status").innerText), null, { timeout: 15000 });
  const runDoneAt = +((Date.now() - sc.client.firstWall) / 1000).toFixed(3);
  await sleep(3800);
  const outBox = await boxOf("#pg-output");
  await realMove(page, [runBox.x + runBox.width / 2, runBox.y + runBox.height / 2], [outBox.x + 110, outBox.y + outBox.h + 22], 600, track, { marker: m });
  await sleep(1400);
  const final = await page.evaluate(() => ({
    status: document.getElementById("pg-status").innerText.trim(),
    output: document.getElementById("pg-output").innerText.trim(),
    source: document.getElementById("pg-source").value,
    boxes: Object.fromEntries(["pg-source", "pg-run", "pg-output", "pg-status", "pg-out-title", "pg-ed-title", "pg-examples"].map((id) => { const e = document.getElementById(id); if (!e) return [id, null]; const r = e.getBoundingClientRect(); return [id, { x: r.x, y: r.y, w: r.width, h: r.height }]; })),
    scrollY: window.scrollY,
  }));
  await page.screenshot({ path: path.join(outDir, "final.png") });
  const cap = await sc.stop({
    pointer: track, pageInfo: { initial, exampleButton: exBox, sourceBox: srcBox },
    during: { clickRunAt, runDoneAt }, after: final,
  });
  await ctx.close();
  const status = final.status.match(/Compile\s+(\d+)\s+ms\s+·\s+Run\s+(\d+)\s+ms\s+·\s+(\d+)\s+lines\s+·\s+Wasm\s+(\d+)\s+B/);
  if (!status) throw new Error("playground capture did not observe a real Compile/Run status line: " + final.status);
  console.log(`playground: ${cap.frameCount} frames, ${cap.span}s, ${cap.rawFps} fps raw; status="${final.status}"; runDoneAt=${runDoneAt}s; scrollY=${final.scrollY}`);
  return cap;
}

// ---------- proofs docs page (real screenshots of the live page) ----------
async function captureProofs(browser) {
  const outDir = path.join(RAW, "proofs");
  ensureDir(outDir);
  const VW = 1920, VH = 1080;
  const ctx = await browser.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.goto(`${SITE}/proofs.html`, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForTimeout(3600);
  await page.screenshot({ path: path.join(outDir, "top.png") });
  await page.evaluate(() => {
    const e = document.getElementById("worked") || document.getElementById("source");
    if (e) window.scrollTo(0, Math.max(0, e.getBoundingClientRect().top + window.scrollY - 80));
  });
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(outDir, "worked.png") });
  await page.evaluate(() => {
    const e = document.getElementById("output");
    if (e) window.scrollTo(0, Math.max(0, e.getBoundingClientRect().top + window.scrollY - 80));
  });
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(outDir, "final.png") });
  const info = await page.evaluate(() => ({
    title: document.title, scrollY: window.scrollY, url: location.href,
    outputText: (document.getElementById("output")?.innerText || "").replace(/\s+/g, " ").slice(0, 1200),
    workedText: (document.getElementById("worked")?.innerText || "").replace(/\s+/g, " ").slice(0, 500),
  }));
  for (const f of ["top.png", "worked.png", "final.png"]) assertNotBlank(path.join(outDir, f), "proofs " + f);
  writeJSON(path.join(outDir, "capture.json"), { url: page.url(), capturedAt: dateStamp(), viewport: { width: VW, height: VH }, screenshots: ["top.png", "worked.png", "final.png"], pageInfo: info });
  await ctx.close();
  console.log(`proofs screenshots: ${info.title}; output section: ${info.outputText.slice(0, 130)}`);
  return { screenshots: ["top.png", "worked.png", "final.png"], pageInfo: info };
}

// ---------- terminal: real velith v0.65.0 from the release tarball in a PTY ----------
async function captureTerminal() {
  const dir = path.join(CAP, "velith/terminal");
  ensureDir(dir);
  const vhome = path.join(ROOT, "tools/velith-home");
  const vbin = path.join(vhome, ".velith/bin/velith");
  const tarPath = path.join(ROOT, `vendor/velith-release/velith-v${VERSION}.tar.gz`);
  let installedVer = fs.existsSync(vbin) ? run(vbin, ["--version"], { cwd: RELEASE, env: { ...process.env, HOME: vhome, PATH: `${path.join(vhome, ".velith/bin")}:${process.env.PATH}` } }).stdout.trim() : "";
  if (installedVer !== `velith ${VERSION}`) {
    console.log(`installing Velith from the verified v${VERSION} release tarball into tools/velith-home ...`);
    fs.rmSync(path.join(vhome, ".velith"), { recursive: true, force: true });
    run("sh", [path.join(RELEASE, "scripts/install.sh"), VERSION], { env: runtimeEnv({ HOME: vhome, VELITH_ARCHIVE: tarPath }) });
  }
  const env = runtimeEnv({ HOME: vhome, PATH: `${path.join(vhome, ".velith/bin")}:${runtimeEnv().PATH}` });
  const ver = run(vbin, ["--version"], { cwd: RELEASE, env }).stdout.trim();
  if (ver !== `velith ${VERSION}`) throw new Error("unexpected Velith version: " + ver);
  const prompt = `velith-v${VERSION} $ `;
  // 1. prove + explain --check in the real extracted release directory
  const spec1 = {
    cwd: RELEASE, prompt,
    env: { HOME: vhome, PATH: env.PATH, LD_LIBRARY_PATH: env.LD_LIBRARY_PATH || "", FONTCONFIG_FILE: env.FONTCONFIG_FILE || "" },
    out: path.join(dir, "transcript-main.json"),
    blocks: [
      { id: "version", cmd: "velith --version", timeout: 30 },
      { id: "prove", cmd: "velith prove stdlib/mathproof.vel demos/mathx.vel", timeout: 90 },
      { id: "explain", cmd: "velith explain --check stdlib/mathproof.vel demos/mathx.vel", timeout: 90 },
    ],
  };
  writeJSON(path.join(dir, "spec-main.json"), spec1);
  run("python3", [path.join(ROOT, "scripts/pty-record.py"), path.join(dir, "spec-main.json")], { env });
  // 2. stale-claim check: a scratch copy of the signed sources where one description comment drifts
  const stale = path.join(dir, "stale-work");
  fs.rmSync(stale, { recursive: true, force: true });
  ensureDir(stale);
  fs.cpSync(path.join(RELEASE, "stdlib"), path.join(stale, "stdlib"), { recursive: true });
  fs.cpSync(path.join(RELEASE, "demos"), path.join(stale, "demos"), { recursive: true });
  const mathx = path.join(stale, "demos/mathx.vel");
  const orig = fs.readFileSync(mathx, "utf8");
  const drifted = orig.replace("// Sum the integers from 1 to n (0 when n <= 0).", "// Sum the integers from 1 to n (edited by the studio stale-claim check).");
  if (drifted === orig) throw new Error("stale-check edit did not change demos/mathx.vel");
  fs.writeFileSync(mathx, drifted);
  const spec2 = {
    cwd: stale, prompt, env: spec1.env, out: path.join(dir, "transcript-stale.json"),
    blocks: [{ id: "stale", cmd: "velith explain --check stdlib/mathproof.vel demos/mathx.vel", timeout: 90 }],
  };
  writeJSON(path.join(dir, "spec-stale.json"), spec2);
  run("python3", [path.join(ROOT, "scripts/pty-record.py"), path.join(dir, "spec-stale.json")], { env });
  // 3. Parse and verify the real outputs
  const main = readJSON(spec1.out), staleTr = readJSON(spec2.out);
  const byId = Object.fromEntries(main.blocks.map((b) => [b.id, b]));
  const proveOut = byId.prove.output, explainOut = byId.explain.output;
  const staleOut = staleTr.blocks[0].output;
  const proveM = /checked (\d+) theorem\(s\), (\d+) step\(s\); checker ([\d.]+) ms, kernel compile ([\d.]+) ms/.exec(proveOut);
  if (!proveM) throw new Error("prove output has no summary line:\n" + proveOut);
  const thmCount = +proveM[1], stepCount = +proveM[2], checkerMs = +proveM[3], kernelMs = +proveM[4];
  if (thmCount !== 18 || stepCount !== 180) throw new Error(`unexpected proof totals: ${thmCount} theorems, ${stepCount} steps`);
  const ex1 = /checked stdlib\/mathproof\.explain\.txt: (\d+) claims, (\d+) theorem\(s\)/.exec(explainOut);
  const ex2 = /checked demos\/mathx\.explain\.txt: (\d+) claims, (\d+) theorem\(s\)/.exec(explainOut);
  if (!ex1 || !ex2) throw new Error("explain output is missing expected check lines:\n" + explainOut);
  if (!/error\[P012\]/.test(staleOut)) throw new Error("stale-claim run did not report P012:\n" + staleOut);
  const theoremLines = byId.prove.lines.filter((l) => /^stdlib\/|^demos\//.test(l.text)).map((l) => l.text);
  const demoNames = theoremLines.filter((l) => l.startsWith("demos/")).map((l) => (/:\s*(\w+)\s+about/.exec(l) || [])[1]).filter(Boolean);
  const evidence = {
    capturedAt: new Date().toISOString(), date: dateStamp(), version: ver, releaseTag: `v${VERSION}`,
    releaseTarball: `vendor/velith-release/velith-v${VERSION}.tar.gz`, releaseUrl: `https://github.com/opencodepers/velith/releases/tag/v${VERSION}`,
    node: process.version, os: process.platform, arch: process.arch,
    prove: { cmd: byId.prove.cmd, exit: byId.prove.exit, theoremCount: thmCount, stepCount: stepCount, checkerMs, kernelMs, wallMs: byId.prove.enterToSentinelMs,
      summaryLine: proveOut.split("\n").find((l) => /^checked /.test(l)), theoremLines, demoTheorems: demoNames, output: proveOut },
    explain: { cmd: byId.explain.cmd, exit: byId.explain.exit, mathClaims: +ex1[1], mathTheorems: +ex1[2], demoClaims: +ex2[1], demoTheorems: +ex2[2],
      claimsTotal: +ex1[1] + +ex2[1], output: explainOut },
    stale: { cmd: staleTr.blocks[0].cmd, exit: staleTr.blocks[0].exit, errorLine: staleOut.split("\n").find((l) => /P012/.test(l)), output: staleOut },
    versionLine: byId.version.output.trim(), blocks: main.blocks,
  };
  writeJSON(path.join(dir, "evidence.json"), evidence);
  writeText(path.join(dir, "prove-output.txt"), proveOut + "\n");
  writeText(path.join(dir, "explain-output.txt"), explainOut + "\n");
  writeText(path.join(dir, "stale-output.txt"), staleOut + "\n");
  console.log(`terminal: ${ver}; prove=${thmCount} theorems/${stepCount} steps, checker ${checkerMs} ms, kernel compile ${kernelMs} ms; explain=${evidence.explain.claimsTotal} claims; stale=P012 exit ${evidence.stale.exit}`);
  return evidence;
}

// ---------- main ----------
async function main() {
  ensureDir(RAW);
  const summary = { capturedAt: new Date().toISOString(), date: dateStamp(), site: SITE, source: "live site screen capture + release tarball PTY" };
  if (want("flow-desktop") || want("flow-mobile") || want("orbit") || want("playground") || want("proofs")) {
    const browser = await launchBrowser();
    try {
      if (want("flow-desktop")) {
        const cap = await captureFlowDesktop(browser);
        summary.flowDesktop = await normalizeScreencastClip({ rawDir: path.join(RAW, "flow-desktop"), outDir: path.join(CLIPS, "velith-flow-desktop"), id: "velith-flow-desktop", start: 0.25, duration: 8.5, fps: FPS, scale: "1920:1080", note: "live https://opencodepers.github.io/velith/flow.html at 1440x810, real pointer pull" });
      }
      if (want("flow-mobile")) {
        const cap = await captureFlowMobile(browser);
        summary.flowMobile = await normalizeScreencastClip({ rawDir: path.join(RAW, "flow-mobile"), outDir: path.join(CLIPS, "velith-flow-mobile"), id: "velith-flow-mobile", start: 0.2, duration: 6.5, fps: FPS, note: "live flow.html at 390x844 viewport, device pixel ratio 2, real pointer pull" });
      }
      if (want("orbit")) {
        const cap = await captureOrbit(browser);
        summary.orbit = await normalizeScreencastClip({ rawDir: path.join(RAW, "orbit"), outDir: path.join(CLIPS, "velith-orbit"), id: "velith-orbit", start: 0.2, duration: 5.0, fps: FPS, scale: "1920:1080", note: "live https://opencodepers.github.io/velith/orbit.html (new in v0.66) at 1440x810 with real pointer rotation" });
      }
      if (want("playground")) {
        const cap = await capturePlayground(browser);
        summary.playground = await normalizeScreencastClip({ rawDir: path.join(RAW, "playground"), outDir: path.join(CLIPS, "velith-playground"), id: "velith-playground", start: 0.1, duration: 11.4, fps: FPS, note: "live playground.html at 1920x1080: click Map and Set preset, click Run, real Wasm output" });
      }
      if (want("proofs")) {
        const cap = await captureProofs(browser);
        summary.proofs = { screenshots: cap.screenshots, pageInfo: cap.pageInfo };
      }
    } finally { await browser.close(); }
  }
  if (want("terminal")) {
    summary.terminal = await captureTerminal();
  }
  // merge with previous summary if partial run
  const sumPath = path.join(CAP, "velith/summary.json");
  const prev = fs.existsSync(sumPath) ? readJSON(sumPath) : {};
  writeJSON(sumPath, { ...prev, ...summary });
  console.log("capture-velith complete:", sumPath);
}
main().catch((e) => { console.error(e); process.exit(1); });
