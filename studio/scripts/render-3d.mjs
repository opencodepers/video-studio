// Render video 2 (Gouge v1.10.0 + OpenEmber v0.28.0): horizontal + vertical cuts, 30 fps.
// Usage: node scripts/render-3d.mjs [--h] [--v]   (default: both)
import path from "node:path";
import fs from "node:fs";
import { ROOT, OUT, startStaticServer, launchBrowser, writeJSON, dateStamp } from "./lib/studio.mjs";
import { renderVideoClip } from "./lib/player.mjs";

const args = process.argv.slice(2);
const onlyH = args.includes("--h"), onlyV = args.includes("--v");
const doH = onlyH || !onlyV, doV = onlyV || !onlyH;
const DIR = path.join(OUT, "video-2-3d-tools");

const srv = await startStaticServer(ROOT);
const browser = await launchBrowser();
const results = [];
try {
  if (doH) {
    results.push(await renderVideoClip({
      scenePath: "scenes/tools-horizontal.html", width: 1920, height: 1080, fps: 30, duration: 52.5,
      outFile: path.join(DIR, "gouge-openember-horizontal-1080p.mp4"), mood: "tools",
      baseUrl: srv.url, browser,
    }));
  }
  if (doV) {
    results.push(await renderVideoClip({
      scenePath: "scenes/tools-vertical.html", width: 1080, height: 1920, fps: 30, duration: 53.5,
      outFile: path.join(DIR, "gouge-openember-vertical-1080x1920.mp4"), mood: "tools",
      baseUrl: srv.url, browser,
    }));
  }
  {
    const metaPath = path.join(DIR, "render-meta.json");
    const prev = fs.existsSync(metaPath) ? JSON.parse(fs.readFileSync(metaPath, "utf8")) : { clips: [] };
    const fresh = results.map((r) => ({ file: path.basename(r.outFile), audio: path.basename(r.wav), frames: r.frames, duration: r.duration, width: r.width, height: r.height }));
    const byFile = new Map([...(prev.clips || []).map((c) => [c.file, c]), ...fresh.map((c) => [c.file, c])]);
    writeJSON(metaPath, {
      video: "Gouge v1.10.0 + OpenEmber v0.28.0", renderedAt: new Date().toISOString(), date: dateStamp(), fps: 30,
      clips: [...byFile.values()],
    });
  }
} finally {
  await browser.close();
  await srv.close();
}
console.log("render-3d complete:", results.map((r) => r.outFile).join(", "));
