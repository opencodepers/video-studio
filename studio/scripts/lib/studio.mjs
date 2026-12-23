import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import http from "node:http";
import { spawnSync, spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const HOME = process.env.HOME || os.homedir();
export const CAP = path.join(ROOT, "captures");
export const CLIPS = path.join(ROOT, "clips");
export const OUT = path.join(ROOT, "out");

export function firstExisting(list, fallback = null) {
  for (const p of list) if (p && fs.existsSync(p)) return p;
  return fallback;
}

export const FFMPEG = firstExisting([
  process.env.FFMPEG,
  path.join(HOME, "tools/bin/ffmpeg"),
  path.join(HOME, ".local/bin/ffmpeg"),
  "/usr/bin/ffmpeg",
  "/usr/local/bin/ffmpeg",
], "ffmpeg");
export const FFPROBE = firstExisting([
  process.env.FFPROBE,
  path.join(HOME, "tools/bin/ffprobe"),
  path.join(HOME, ".local/bin/ffprobe"),
  "/usr/bin/ffprobe",
  "/usr/local/bin/ffprobe",
], "ffprobe");

export function runtimeEnv(extra = {}) {
  const env = { ...process.env, ...extra };
  const parts = [];
  const prepend = (p) => { if (p && fs.existsSync(p)) parts.push(p); };
  prepend(path.join(HOME, ".local/bin"));
  prepend(path.join(HOME, ".cargo/bin"));
  prepend(path.join(ROOT, "tools/sysroot/usr/lib/x86_64-linux-gnu"));
  prepend(path.join(ROOT, "tools/sysroot/lib/x86_64-linux-gnu"));
  if (env.LD_LIBRARY_PATH) parts.push(env.LD_LIBRARY_PATH);
  env.LD_LIBRARY_PATH = parts.join(":");
  env.PATH = [path.join(HOME, ".local/bin"), path.join(HOME, ".cargo/bin"), env.PATH || ""].filter(Boolean).join(":");
  const fc = path.join(ROOT, "tools/fontconfig/fonts.conf");
  if (fs.existsSync(fc)) env.FONTCONFIG_FILE = fc;
  const icd = path.join(ROOT, "tools/vulkan/lvp_icd.json");
  if (fs.existsSync(icd)) {
    env.VK_ICD_FILENAMES = icd;
    env.VK_DRIVER_FILES = icd;
    env.WGPU_BACKEND = env.WGPU_BACKEND || "vulkan";
  }
  return env;
}

export function ensureDir(p) { fs.mkdirSync(p, { recursive: true }); return p; }
export function readJSON(p) { return JSON.parse(fs.readFileSync(p, "utf8")); }
export function writeJSON(p, obj) { ensureDir(path.dirname(p)); fs.writeFileSync(p, JSON.stringify(obj, null, 2) + "\n"); }
export function writeText(p, text) { ensureDir(path.dirname(p)); fs.writeFileSync(p, text); }

export function run(cmd, args = [], opts = {}) {
  const res = spawnSync(cmd, args, {
    cwd: opts.cwd || ROOT,
    env: opts.env || runtimeEnv(),
    encoding: opts.binary ? "buffer" : "utf8",
    maxBuffer: opts.maxBuffer || 1024 * 1024 * 256,
    timeout: opts.timeout || 0,
    input: opts.input,
  });
  if (res.error) throw res.error;
  if (opts.check !== false && res.status !== 0) {
    const err = new Error(`${cmd} ${args.join(" ")} failed (${res.status}):\n${(res.stderr || "").toString().slice(-3000)}`);
    err.status = res.status; err.stdout = res.stdout; err.stderr = res.stderr;
    throw err;
  }
  return res;
}

export function ffprobe(file) {
  const res = run(FFPROBE, ["-v", "error", "-print_format", "json", "-show_format", "-show_streams", file]);
  return JSON.parse(res.stdout);
}

export function stripAnsi(s) {
  return String(s)
    .replace(/\x1b\][^\x07]*(?:\x07|\x1b\\)/g, "")
    .replace(/\x1b\[[0-?]*[ -/]*[@-~]/g, "")
    .replace(/\x1b[@-_]/g, "");
}

export function humanBytes(n) {
  if (n >= 1024 ** 3) return (n / 1024 ** 3).toFixed(2) + " GiB";
  if (n >= 1024 ** 2) return (n / 1024 ** 2).toFixed(1) + " MiB";
  if (n >= 1024) return (n / 1024).toFixed(1) + " KiB";
  return n + " B";
}

// Check that a frame is not blank/black. Decodes a 32x32 grayscale thumbnail with ffmpeg.
export function imageStats(file) {
  const res = run(FFMPEG, ["-v", "error", "-i", file, "-vf", "scale=32:32,format=gray", "-frames:v", "1", "-f", "rawvideo", "-"], { binary: true });
  const b = res.stdout;
  let min = 255, max = 0, sum = 0, sum2 = 0;
  for (const v of b) { if (v < min) min = v; if (v > max) max = v; sum += v; sum2 += v * v; }
  const n = b.length || 1;
  const mean = sum / n;
  const std = Math.sqrt(Math.max(0, sum2 / n - mean * mean));
  return { bytes: b.length, min, max, range: max - min, mean, std };
}

export function assertNotBlank(file, label = file) {
  const s = imageStats(file);
  if (s.bytes < 100 || s.range < 8 || s.std < 2.0) {
    throw new Error(`blank or near-uniform capture frame (${label}): range=${s.range} std=${s.std.toFixed(2)} mean=${s.mean.toFixed(1)}`);
  }
  return s;
}

// ---------- static server for scenes and the videos page ----------
const MIME = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8", ".json": "application/json; charset=utf-8",
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".svg": "image/svg+xml",
  ".webp": "image/webp", ".mp4": "video/mp4", ".webm": "video/webm", ".wav": "audio/wav", ".txt": "text/plain; charset=utf-8",
  ".md": "text/plain; charset=utf-8", ".ttf": "font/ttf", ".ico": "image/x-icon",
};
export function startStaticServer(rootDir = ROOT, port = 0, host = "127.0.0.1") {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      try {
        const u = new URL(req.url, "http://127.0.0.1");
        let rel = decodeURIComponent(u.pathname);
        if (rel.endsWith("/")) rel += "index.html";
        const file = path.normalize(path.join(rootDir, rel));
        if (!file.startsWith(path.normalize(rootDir))) { res.writeHead(403); res.end("forbidden"); return; }
        let st;
        try { st = fs.statSync(file); } catch { res.writeHead(404); res.end("not found: " + rel); return; }
        if (st.isDirectory()) { res.writeHead(302, { Location: u.pathname + "/" }); res.end(); return; }
        const type = MIME[path.extname(file).toLowerCase()] || "application/octet-stream";
        const isMedia = /^video\//.test(type) || /\.(mp4|webm)$/i.test(file);
        if (isMedia && req.headers.range) {
          const m = /bytes=(\d*)-(\d*)/.exec(req.headers.range);
          const start = m && m[1] ? Number(m[1]) : 0;
          const end = m && m[2] ? Math.min(Number(m[2]), st.size - 1) : st.size - 1;
          res.writeHead(206, { "Content-Type": type, "Content-Length": end - start + 1, "Content-Range": `bytes ${start}-${end}/${st.size}`, "Accept-Ranges": "bytes" });
          fs.createReadStream(file, { start, end }).pipe(res);
          return;
        }
        res.writeHead(200, { "Content-Type": type, "Content-Length": st.size, "Cache-Control": "no-store", "Accept-Ranges": "bytes" });
        fs.createReadStream(file).pipe(res);
      } catch (e) { res.writeHead(500); res.end(String(e)); }
    });
    server.on("error", reject);
    server.listen(port, host, () => resolve({ server, port: server.address().port, url: `http://${host === "0.0.0.0" ? "127.0.0.1" : host}:${server.address().port}`, close: () => new Promise((r) => server.close(r)) }));
  });
}

export async function launchBrowser() {
  process.env.LD_LIBRARY_PATH = runtimeEnv().LD_LIBRARY_PATH;
  process.env.FONTCONFIG_FILE = runtimeEnv().FONTCONFIG_FILE;
  const { chromium } = await import("playwright");
  return chromium.launch({
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage", "--force-color-profile=srgb", "--disable-lcd-text", "--hide-scrollbars", "--mute-audio"],
  });
}

// ---------- clip normalisation ----------
function concatList(filesWithDurations, listFile) {
  let txt = "ffconcat version 1.0\n";
  for (const f of filesWithDurations) {
    txt += `file '${f.file.replace(/'/g, "'\\''")}'\nduration ${Math.max(0.001, f.duration).toFixed(6)}\n`;
  }
  txt += `file '${filesWithDurations[filesWithDurations.length - 1].file.replace(/'/g, "'\\''")}'\n`;
  fs.writeFileSync(listFile, txt);
}

export async function normalizeScreencastClip({ rawDir, outDir, id, start = 0, duration = null, fps = 30, scale = null, note = "", minDuration = 2 }) {
  const capture = readJSON(path.join(rawDir, "capture.json"));
  const frames = capture.frames;
  if (!frames || frames.length < 4) throw new Error(`capture ${rawDir} has too few frames (${frames?.length || 0})`);
  const t0 = frames[0].ts;
  const span = frames[frames.length - 1].ts - t0;
  const useDur = duration ? Math.min(duration, span - start) : span - start;
  if (useDur < minDuration) throw new Error(`capture ${rawDir} too short: ${useDur.toFixed(2)} s`);
  const items = [];
  for (let i = 0; i < frames.length; i++) {
    const f = frames[i];
    const next = frames[i + 1];
    const d = next ? next.ts - f.ts : 0.08;
    items.push({ file: path.join(rawDir, f.file), duration: Math.max(0.002, d) });
  }
  const rawMeanFps = frames.length / Math.max(0.001, span);
  if (rawMeanFps < 2) throw new Error(`capture ${rawDir} frame rate too low: ${rawMeanFps.toFixed(1)} fps`);
  ensureDir(path.join(outDir, "frames"));
  for (const f of fs.readdirSync(path.join(outDir, "frames"))) fs.unlinkSync(path.join(outDir, "frames", f));
  const listFile = path.join(outDir, "frames.ffconcat");
  concatList(items, listFile);
  const vf = [`fps=${fps}`];
  if (scale) vf.push(`scale=${scale}:flags=lanczos`);
  vf.push("format=yuvj420p");
  run(FFMPEG, ["-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", listFile, "-ss", String(start), "-t", useDur.toFixed(4), "-vf", vf.join(","), "-q:v", "1", "-start_number", "0", path.join(outDir, "frames", "f_%05d.jpg")]);
  fs.unlinkSync(listFile);
  const jpgs = fs.readdirSync(path.join(outDir, "frames")).filter((f) => f.endsWith(".jpg")).sort();
  if (jpgs.length < Math.round(useDur * fps) - 2) throw new Error(`normalised clip ${id} has ${jpgs.length} frames, expected about ${Math.round(useDur * fps)}`);
  const probe = ffprobe(path.join(outDir, "frames", jpgs[0]));
  const v = probe.streams[0];
  const meta = {
    id, fps, width: v.width, height: v.height, frameCount: jpgs.length, duration: +(jpgs.length / fps).toFixed(4),
    source: path.relative(ROOT, rawDir), spanCaptured: +span.toFixed(3), rawFps: +rawMeanFps.toFixed(2), startOffset: start, note,
    pointer: fs.existsSync(path.join(rawDir, "pointer.json")) ? readJSON(path.join(rawDir, "pointer.json")) : [],
    pointerViewport: capture.viewport || null,
    capturedAt: capture.capturedAt || null, url: capture.url || null,
  };
  writeJSON(path.join(outDir, "clip.json"), meta);
  // sample three frames for blankness
  for (const i of [0, Math.floor(jpgs.length / 2), jpgs.length - 1]) {
    assertNotBlank(path.join(outDir, "frames", jpgs[i]), `${id} frame ${i}`);
  }
  return meta;
}

export async function normalizeImageSequenceClip({ files, outDir, id, fps = 30, note = "", hold = 1, scale = null, keepNative = true }) {
  if (!files.length) throw new Error(`no files for clip ${id}`);
  ensureDir(path.join(outDir, "frames"));
  for (const f of fs.readdirSync(path.join(outDir, "frames"))) fs.unlinkSync(path.join(outDir, "frames", f));
  const listFile = path.join(outDir, "frames.ffconcat");
  concatList(files.map((f) => ({ file: f, duration: hold / fps })), listFile);
  const vf = [];
  if (scale) vf.push(`scale=${scale}:flags=lanczos`);
  vf.push("format=yuvj420p");
  run(FFMPEG, ["-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", listFile, "-vf", vf.join(","), "-r", String(fps), "-q:v", "1", "-start_number", "0", path.join(outDir, "frames", "f_%05d.jpg")]);
  fs.unlinkSync(listFile);
  const jpgs = fs.readdirSync(path.join(outDir, "frames")).filter((f) => f.endsWith(".jpg")).sort();
  const probe = ffprobe(path.join(outDir, "frames", jpgs[0]));
  const meta = { id, fps, width: probe.streams[0].width, height: probe.streams[0].height, frameCount: jpgs.length, duration: +(jpgs.length / fps).toFixed(4), loop: false, note, sourceFiles: files.length };
  writeJSON(path.join(outDir, "clip.json"), meta);
  return meta;
}

export function fmtDuration(sec) {
  const m = Math.floor(sec / 60), s = sec - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, "0")}`;
}

export function dateStamp(d = new Date()) {
  return d.toISOString().slice(0, 10);
}
