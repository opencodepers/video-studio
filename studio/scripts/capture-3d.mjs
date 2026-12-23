// Real 3D-tool footage for video 2:
//   Gouge v1.10.0  - progressive sculpt stages rendered by `gouge render` from a real
//                    `gouge new` head plus slices of examples/strokes/stone.json, the real
//                    48-frame `gouge turntable`, and real normal/AO bake maps.
//   OpenEmber v0.28.0 - real rendered frames of the fireball-64.ember simulation, rendered by
//                    `openember-cli render` with the lavapipe Vulkan driver.
// Writes captures/tools/summary.json and clips/{gouge-stages,gouge-turntable,openember-fireball}.
//
// Usage: node scripts/capture-3d.mjs [--force-stages] [--force-turntable] [--force-openember]
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import {
  ROOT, CAP as CAPTURES, CLIPS, runtimeEnv, ensureDir, writeJSON, readJSON, dateStamp, assertNotBlank,
  normalizeImageSequenceClip, ffprobe,
} from "./lib/studio.mjs";

const forceStages = process.argv.includes("--force-stages");
const forceTurntable = process.argv.includes("--force-turntable");
const forceOpenember = process.argv.includes("--force-openember");

const GOUGE_DIR = path.join(ROOT, "vendor/3d-release/gouge");
const GOUGE = path.join(GOUGE_DIR, "gouge");
const GOUGE_EXAMPLES = path.join(ROOT, "vendor/gouge/examples/strokes/stone.json");
const OUT = path.join(CAPTURES, "tools");
const GDIR = path.join(OUT, "gouge");
const ODIR = path.join(OUT, "openember");
const SUMMARY_FILE = path.join(OUT, "summary.json");

const env = { ...process.env, ...runtimeEnv() };
const sh = (cmd, args, label, opts = {}) => {
  const r = spawnSync(cmd, args, { cwd: ROOT, env, encoding: "utf8", timeout: 0, maxBuffer: 64 * 1024 * 1024, ...opts });
  if (r.error) throw r.error;
  if (r.status !== 0 && !opts.allowFail) {
    throw new Error(`${label} failed (exit ${r.status})\nSTDOUT:\n${(r.stdout || "").slice(-1500)}\nSTDERR:\n${(r.stderr || "").slice(-1500)}`);
  }
  return { status: r.status, stdout: r.stdout || "", stderr: r.stderr || "" };
};

function toolVersions() {
  const gv = sh(GOUGE, ["--version"], "gouge --version");
  const oe = path.join(process.env.HOME, "target-openember/release/openember-cli");
  const ov = sh(oe, ["--version"], "openember --version");
  return {
    gouge: { binary: "vendor/3d-release/gouge/gouge", version: gv.stdout.trim(), release: "v1.10.0", url: "https://github.com/opencodepers/gouge/releases/tag/v1.10.0", repo: "https://github.com/opencodepers/gouge" },
    openember: { binary: "built from source at $HOME/target-openember/release/openember-cli", version: ov.stdout.trim(), release: "v0.28.0", url: "https://github.com/opencodepers/openember/releases/tag/v0.28.0", repo: "https://github.com/opencodepers/openember" },
  };
}

// ---------------- Gouge: progressive sculpt stages ----------------
function captureGougeStages() {
  const dir = path.join(GDIR, "stages");
  ensureDir(dir);
  const spec = JSON.parse(fs.readFileSync(GOUGE_EXAMPLES, "utf8"));
  const total = spec.strokes.length;
  const counts = [0, 3, 6, 9, total];
  const doneFile = path.join(dir, "stages.json");
  if (!forceStages && fs.existsSync(doneFile)) {
    const prev = readJSON(doneFile);
    if (prev.stages?.length === counts.length && prev.stages.every((s, i) => fs.existsSync(path.join(dir, `stage_${i}.png`)) && s.strokeCount === counts[i])) {
      console.log(`gouge stages: reusing ${prev.stages.length} real renders`);
      return prev;
    }
  }
  fs.rmSync(dir, { recursive: true, force: true });
  ensureDir(dir);
  const base = path.join(dir, "base.gouge");
  const t0 = Date.now();
  const newOut = sh(GOUGE, ["new", base, "--shape", "head", "--res", "224", "--name", "Stone head", "--force"], "gouge new");
  const stages = [];
  for (let i = 0; i < counts.length; i++) {
    const count = counts[i];
    const doc = path.join(dir, `stage_${i}.gouge`);
    fs.copyFileSync(base, doc);
    const stageSpec = { ...spec, strokes: spec.strokes.slice(0, count) };
    const specFile = path.join(dir, `strokes_${i}.json`);
    fs.writeFileSync(specFile, JSON.stringify(stageSpec, null, 2));
    let brushMs = 0;
    if (count > 0) {
      const b0 = Date.now();
      sh(GOUGE, ["brush", doc, "--stroke", specFile], `gouge brush stage ${i}`);
      brushMs = Date.now() - b0;
    }
    const info = JSON.parse(sh(GOUGE, ["info", "--json", doc], `gouge info stage ${i}`).stdout);
    const png = path.join(dir, `stage_${i}.png`);
    const r0 = Date.now();
    sh(GOUGE, ["render", doc, "--out", png, "--width", "800", "--height", "800", "--material", "clay", "--supersample", "2", "--yaw=-0.45", "--pitch=0.06"], `gouge render stage ${i}`);
    const renderMs = Date.now() - r0;
    assertNotBlank(png, `gouge stage ${i}`);
    stages.push({
      index: i, strokeCount: count, totalStrokes: total, strokeSpec: specFile, doc: path.relative(ROOT, doc), png: path.relative(ROOT, png),
      triangles: info.triangles, vertices: info.vertices, resolution: info.resolution,
      activeBlocks: info.subtools?.subtools?.[info.subtools.active]?.active_blocks ?? info.volume?.active_blocks ?? null,
      voxelSizeMm: info.voxel_size_mm, brushMs, renderMs, renderCommand: `gouge render <stage_${i}.gouge> --out stage_${i}.png --width 800 --height 800 --material clay --supersample 2 --yaw=-0.45 --pitch=0.06`,
    });
    console.log(`gouge stage ${i}: ${count}/${total} strokes -> ${info.triangles} triangles, ${info.vertices} vertices (${brushMs} ms brush, ${renderMs} ms render)`);
  }
  // Remove the large intermediate .gouge files from the capture folder; the full final document stays
  // in captures/gouge_sculpt/stone.gouge. Keep base + final for reproduction.
  for (let i = 1; i < counts.length - 1; i++) fs.rmSync(path.join(dir, `stage_${i}.gouge`), { force: true });
  fs.rmSync(base, { force: true });
  const out = {
    source: "gouge new --shape head --res 224 + vendor/gouge/examples/strokes/stone.json (11 real brush stroke groups)",
    inputSpec: "vendor/gouge/examples/strokes/stone.json", strokeGroups: total,
    capturedAt: new Date().toISOString(), totalMs: Date.now() - t0, newOutputTail: newOut.stdout.trim().split("\n").slice(-3),
    stages,
  };
  writeJSON(doneFile, out);
  return out;
}

function ensureGougeTurntable(stageInfo) {
  const ttDir = path.join(GDIR, "turntable");
  const finalDoc = stageInfo.stages[stageInfo.stages.length - 1].doc;
  const have = () => fs.existsSync(ttDir) && fs.readdirSync(ttDir).filter((f) => /^turntable_\d+\.png$/.test(f)).length;
  if (forceTurntable || have() < 48) {
    fs.rmSync(ttDir, { recursive: true, force: true });
    ensureDir(ttDir);
    const t0 = Date.now();
    // 48 frames, 800 px, real renders by the official Gouge binary.
    sh(GOUGE, ["turntable", finalDoc, "--out", ttDir, "--frames", "48", "--res", "800", "--material", "clay", "--supersample", "2", "--fps", "15"], "gouge turntable");
    console.log(`gouge turntable rendered in ${Date.now() - t0} ms`);
  } else {
    console.log(`gouge turntable: reusing ${have()} real frames`);
  }
  const files = fs.readdirSync(ttDir).filter((f) => /^turntable_\d+\.png$/.test(f)).sort().map((f) => path.join(ttDir, f));
  for (const f of files) assertNotBlank(f, "gouge turntable " + path.basename(f));
  const first = ffprobe(files[0]).streams[0];
  const bakeDir = path.join(GDIR, "bake");
  const bakes = fs.existsSync(bakeDir) ? fs.readdirSync(bakeDir).filter((f) => f.endsWith(".png")).map((f) => {
    const st = fs.statSync(path.join(bakeDir, f));
    return { file: path.relative(ROOT, path.join(bakeDir, f)), bytes: st.size };
  }) : [];
  return {
    frameCount: files.length, width: first.width, height: first.height, files, outputDir: path.relative(ROOT, ttDir),
    command: "gouge turntable <stage_4.gouge> --out turntable --frames 48 --res 800 --material clay --supersample 2 --fps 15",
    totalRotationDeg: 360, bakes,
  };
}

// ---------------- OpenEmber: real simulation frames ----------------
function ensureOpenEmber() {
  const project = path.join(ODIR, "fireball-64.ember");
  const framesDir = path.join(ODIR, "frames_fireball");
  ensureDir(framesDir);
  const have = () => fs.readdirSync(framesDir).filter((f) => /^fireball_\d+\.png$/.test(f)).length;
  if (fs.existsSync(project)) {
    const proj = JSON.parse(fs.readFileSync(project, "utf8"));
    const sim = proj.document.graph.nodes.find((n) => n.type === "simulation");
    var meta = {
      projectFile: path.relative(ROOT, project), projectName: proj.document.name, savedBy: proj.saved_by,
      gridResolution: sim.grid_resolution, frameRate: sim.frame_rate, substeps: sim.substeps, pressureIterations: sim.pressure_iterations,
      buoyancy: sim.buoyancy, vorticityConfinement: sim.vorticity_confinement, turbulence: sim.turbulence,
      smokeDissipation: sim.smoke_dissipation, temperatureDissipation: sim.temperature_dissipation,
    };
  }
  let rendered = false, renderMs = null;
  if (forceOpenember || have() < 60) {
    const oe = path.join(process.env.HOME, "target-openember/release/openember-cli");
    const t0 = Date.now();
    sh(oe, ["render", "--project", project, "--frame", "18..77", "--out", framesDir, "--format", "png", "--resolution", "800x450"], "openember-cli render");
    renderMs = Date.now() - t0;
    rendered = true;
  }
  const files = fs.readdirSync(framesDir).filter((f) => /^fireball_\d+\.png$/.test(f)).sort().map((f) => path.join(framesDir, f));
  if (files.length < 60) throw new Error(`openember frames missing: ${files.length}/60`);
  for (const f of files) assertNotBlank(f, "openember " + path.basename(f));
  const probe = ffprobe(files[0]).streams[0];
  return {
    ...meta, frameStart: 18, frameEnd: 77, frameCount: files.length, width: probe.width, height: probe.height,
    files, outputDir: path.relative(ROOT, framesDir), renderedNow: rendered, renderMs,
    command: "openember-cli render --project fireball-64.ember --frame 18..77 --out frames_fireball --format png --resolution 800x450",
    note: "OpenEmber v0.28.0 official binary needs GLIBC 2.43; this VM has 2.39, so the CLI was built from the v0.28.0 source with Rust 1.95.0 and renders on the lavapipe Vulkan driver.",
  };
}

// ---------------- main ----------------
ensureDir(OUT);
const summary = fs.existsSync(SUMMARY_FILE) ? readJSON(SUMMARY_FILE) : {};
summary.capturedAt = new Date().toISOString();
summary.date = dateStamp();
summary.source = "Gouge v1.10.0 official Linux binary + OpenEmber v0.28.0 built from source, Vulkan lavapipe 25.2.8";
summary.tools = toolVersions();

console.log("== gouge stages ==");
const stageInfo = captureGougeStages();
summary.gougeStages = stageInfo;
console.log("== gouge turntable ==");
summary.gougeTurntable = ensureGougeTurntable(stageInfo);
console.log("== openember ==");
summary.openember = ensureOpenEmber();

// ---------------- clips ----------------
console.log("== clips ==");
const STAGE_HOLD = 15; // 0.5 s per real stage at 30 fps
summary.gougeStagesClip = await normalizeImageSequenceClip({
  files: stageInfo.stages.map((s) => path.join(ROOT, s.png)), outDir: path.join(CLIPS, "gouge-stages"), id: "gouge-stages",
  fps: 30, hold: STAGE_HOLD, note: "five real gouge render PNGs: base head -> 3/6/9/11 stroke groups of examples/strokes/stone.json",
});
summary.gougeTurntableClip = await normalizeImageSequenceClip({
  files: summary.gougeTurntable.files, outDir: path.join(CLIPS, "gouge-turntable"), id: "gouge-turntable",
  fps: 30, hold: 2, note: "48 real gouge turntable frames, held 2 frames each (15 fps effective, 3.2 s per full turn)",
});
summary.openemberClip = await normalizeImageSequenceClip({
  files: summary.openember.files, outDir: path.join(CLIPS, "openember-fireball"), id: "openember-fireball",
  fps: 30, hold: 1, note: "60 real openember-cli render frames (simulated at 60 fps, replayed at 30 fps = 0.5x)",
});
for (const c of [summary.gougeStagesClip, summary.gougeTurntableClip, summary.openemberClip]) {
  console.log(`clip ${c.id}: ${c.width}x${c.height}, ${c.frameCount} frames, ${c.duration}s @ ${c.fps} fps`);
}
writeJSON(SUMMARY_FILE, summary);
console.log("capture-3d complete: " + SUMMARY_FILE);
