// Deterministic frame-by-frame renderer for the Primer-styled scene pages.
// Each scene exposes window.renderAt(t) which sets every visual from t alone;
// we call it for every frame, await its image decodes, then grab a screenshot
// from Chromium and pipe JPEG frames straight into ffmpeg (H.264 + AAC).
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { ROOT, FFMPEG, launchBrowser, startStaticServer, ensureDir, run, fmtDuration } from "./studio.mjs";
import { synthScore } from "./audio.mjs";

export async function openScene(browser, baseUrl, sceneRel, width, height, { dpr = 1 } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dpr });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  const resp = await page.goto(`${baseUrl}/${sceneRel}`, { waitUntil: "domcontentloaded", timeout: 60000 });
  if (!resp || !resp.ok()) throw new Error(`cannot load ${sceneRel}: ${resp && resp.status()}`);
  await page.waitForFunction(() => window.SCENE_READY === true || !!window.SCENE_ERROR, null, { timeout: 90000 });
  const sceneErr = await page.evaluate(() => window.SCENE_ERROR || null);
  if (sceneErr) throw new Error(`scene ${sceneRel} failed to boot: ${sceneErr}`);
  if (errors.length) throw new Error(`scene ${sceneRel} errors:\n${errors.join("\n")}`);
  return { ctx, page, errors };
}

export async function snapshotAt(page, t, outFile, type = "png") {
  await page.evaluate((tt) => window.renderAt(tt), t);
  await page.screenshot({ path: outFile, type, ...(type === "jpeg" ? { quality: 92 } : {}) });
  return outFile;
}

export async function renderVideoClip({
  scenePath, width, height, fps = 30, duration, outFile, audioFile = null, mood = "velith",
  baseUrl, browser, log = console.log, framePrefix = null, jpegQuality = 93,
}) {
  const totalFrames = Math.round(duration * fps);
  ensureDir(path.dirname(outFile));
  let wav = audioFile;
  if (!wav) {
    wav = outFile.replace(/\.mp4$/i, ".wav");
    synthScore({ duration, mood, file: wav });
  }
  if (framePrefix) {
    ensureDir(path.dirname(framePrefix));
    fs.rmSync(path.dirname(framePrefix), { recursive: true, force: true });
    ensureDir(path.dirname(framePrefix));
  }
  const args = [
    "-y", "-v", "error",
    "-f", "image2pipe", "-vcodec", "mjpeg", "-framerate", String(fps), "-i", "pipe:0",
    "-i", wav,
    "-vf", "scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p",
    "-c:v", "libx264", "-preset", "medium", "-crf", "17", "-pix_fmt", "yuv420p", "-r", String(fps),
    "-color_range", "tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
    "-c:a", "aac", "-b:a", "192k", "-ar", "48000",
    "-movflags", "+faststart", "-shortest",
    outFile,
  ];
  const ff = spawn(FFMPEG, args, { stdio: ["pipe", "ignore", "pipe"] });
  let ffErr = "";
  ff.stderr.on("data", (d) => { ffErr += d.toString(); });
  const ffDone = new Promise((resolve, reject) => {
    ff.on("close", (code) => code === 0 ? resolve() : reject(new Error(`ffmpeg exit ${code}: ${ffErr.slice(-1500)}`)));
    ff.on("error", reject);
  });
  const { ctx, page, errors } = await openScene(browser, baseUrl, scenePath, width, height);
  const cdp = await ctx.newCDPSession(page);
  const t0 = Date.now();
  log(`[render] ${scenePath} -> ${path.basename(outFile)}: ${totalFrames} frames, ${fmtDuration(duration)}, ${width}x${height} @ ${fps}`);
  try {
    for (let i = 0; i < totalFrames; i++) {
      const t = i / fps;
      await page.evaluate((tt) => window.renderAt(tt), t);
      if (errors.length) throw new Error(`scene errors at t=${t.toFixed(2)}: ${errors.join(" | ")}`);
      const shot = await cdp.send("Page.captureScreenshot", { format: "jpeg", quality: jpegQuality, captureBeyondViewport: false, fromSurface: true });
      const buf = Buffer.from(shot.data, "base64");
      if (framePrefix) fs.writeFileSync(`${framePrefix}${String(i).padStart(5, "0")}.jpg`, buf);
      if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once("drain", r));
      if (i % 60 === 0 || i === totalFrames - 1) {
        const el = (Date.now() - t0) / 1000;
        log(`[render]   frame ${i + 1}/${totalFrames} t=${t.toFixed(2)}s (${(el).toFixed(0)}s elapsed, ${(el / (i + 1)).toFixed(2)}s/frame)`);
      }
    }
    ff.stdin.end();
    await ffDone;
    if (errors.length) throw new Error(`scene errors: ${errors.join(" | ")}`);
    log(`[render] done ${path.basename(outFile)} in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
    return { outFile, wav, frames: totalFrames, duration, width, height, fps };
  } catch (e) {
    try { ff.stdin.destroy(); } catch {}
    try { ff.kill("SIGKILL"); } catch {}
    throw e;
  } finally {
    await ctx.close().catch(() => {});
  }
}

// CLI: snap <scenePath> <w> <h> <t1,t2,...> <outPrefix> [--jpeg]
if (import.meta.url === `file://${process.argv[1]}`) {
  const [cmd, sceneRel, w, h, times, prefix, ...rest] = process.argv.slice(2);
  if (cmd !== "snap") { console.error("usage: player.mjs snap <scene> <w> <h> <t1,t2> <outPrefix> [--jpeg]"); process.exit(2); }
  const srv = await startStaticServer(ROOT);
  const browser = await launchBrowser();
  try {
    const { page } = await openScene(browser, srv.url, sceneRel, Number(w), Number(h));
    const ts = times.split(",").map(Number);
    ensureDir(path.dirname(prefix));
    for (const t of ts) {
      const file = `${prefix}_t${t.toFixed(2).replace(".", "_")}.${rest.includes("--jpeg") ? "jpg" : "png"}`;
      await snapshotAt(page, t, file, rest.includes("--jpeg") ? "jpeg" : "png");
      console.log("snap", file);
    }
  } finally {
    await browser.close();
    await srv.close();
  }
}
