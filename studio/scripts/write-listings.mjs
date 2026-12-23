// Generate truthful YouTube listing files (JSON + Markdown) from the captured evidence.
import path from "node:path";
import { OUT, CAP, readJSON, writeJSON, writeText, ensureDir } from "./lib/studio.mjs";

const ev = readJSON(path.join(CAP, "velith/terminal/evidence.json"));
const pgRaw = readJSON(path.join(CAP, "velith/raw/playground/capture.json"));
const ts = readJSON(path.join(CAP, "tools/summary.json"));
const fin = ts.gougeStages.stages.at(-1);
const pgm = /Compile (\d+) ms · Run (\d+) ms · (\d+) lines · Wasm (\d+) B/.exec(pgRaw.after.status);
if (!pgm) throw new Error("playground status not parseable");
const [pgText, pgCompile, pgRun, pgLines, pgWasm] = pgm;
const st = ts.gougeStages.stages;
const oe = ts.openember;
const fmt = (n) => Number(n).toLocaleString("en-US");
const checkerMs = ev.prove.checkerMs, kernelMs = ev.prove.kernelMs;
const proveSummary = ev.prove.summaryLine;
const claimMath = ev.explain.mathClaims, claimMathT = ev.explain.mathTheorems, claimDemo = ev.explain.demoClaims, claimDemoT = ev.explain.demoTheorems;

const REPO_V = "https://github.com/opencodepers/velith";
const REL_V = "https://github.com/opencodepers/velith/releases/tag/v0.66.0";
const SITE_V = "https://opencodepers.github.io/velith/";
const REPO_G = "https://github.com/opencodepers/gouge";
const REL_G = "https://github.com/opencodepers/gouge/releases/tag/v1.10.0";
const REPO_O = "https://github.com/opencodepers/openember";
const REL_O = "https://github.com/opencodepers/openember/releases/tag/v0.28.0";

const velithCommon = `Velith is a language for apps that draw and prove things. Every frame in this video is real footage of Velith v0.66.0 (released 23 Dec 2026): the live site drawing with a real pointer, the playground compiling and running a real Velith program in the browser, and the v0.66.0 release tarball running velith prove and velith explain --check in a terminal.

Filmed version: Velith v0.66.0
Repo: ${REPO_V}
Release: ${REL_V}
Live site: ${SITE_V}

What you see:
- flow.html: 156 particles on a 2D canvas, driven by real mouse input (1440x810 viewport), then the same page at its native 390x844 mobile viewport. The two desktop flow shots zoom into the real canvas and play at 0.5x slow motion so the particles are readable; the 390x844 mobile clip plays at real-time 30 fps. Both disclosures are on screen.
- orbit.html (new in v0.66): a wireframe cube (8 vertices) and a 96-point surface cloud, with list element assignment updating each projection in place; pointer-driven rotation; orbit.wasm built in Velith.
- playground.html: the Map and Set preset was selected, then Run was clicked. The page reports: ${pgText} (this capture; timings and sizes can vary per run).
- velith prove stdlib/mathproof.vel demos/mathx.vel, installed from the v0.66.0 release tarball: ${proveSummary}. Exit 0. Checker ${checkerMs} ms and kernel compile ${kernelMs.toFixed(1)} ms are from this run and vary.
- velith explain --check: ${claimMath} claims (${claimMathT} theorems) in stdlib/mathproof.explain.txt plus ${claimDemo} claims (${claimDemoT} theorems) in demos/mathx.explain.txt, ${ev.explain.claimsTotal} claims total, exit 0. In a copy, one doc comment for sum_to was edited; the same check then named the stale claim and exited 1 with error[P012].

Proof scope, stated plainly: these 18 theorems are over Nat and List<Nat> (append, reverse, add, map, sum, mul). This is not a compiler-correctness, overflow, memory-safety, concurrency or sorting proof.

Footage notes: real screen captures of the live site and a real PTY transcript of the installed v0.66.0 tarball; no stock footage, no AI-generated images. Terminal output lines are paced for readability, in real output order. Music is generated in-studio from sine and triangle waves (no third-party audio). No voiceover.`;

const velithHChapters = [
  ["0:00", "Draw it. Prove it."],
  ["0:05", "Flow field, drawn every frame"],
  ["0:14", "Orbit wireframe, new in v0.66"],
  ["0:20", "The same page at 390 px"],
  ["0:27", "Playground: compile and run live"],
  ["0:40", "velith prove: 18 theorems, 180 steps"],
  ["0:57", "velith explain --check and the stale-claim test"],
  ["1:10", "Links and proof scope"],
];
const velithVChapters = [
  ["0:00", "Draw it. Prove it."],
  ["0:04", "Flow field, drawn every frame"],
  ["0:13", "Orbit wireframe, new in v0.66"],
  ["0:19", "The same page at 390 px"],
  ["0:27", "Playground: compile and run live"],
  ["0:41", "velith prove: 18 theorems, 180 steps"],
  ["0:58", "velith explain --check and the stale-claim test"],
  ["1:12", "Links and proof scope"],
];
const velithTags = ["velith", "opencodepers", "programming language", "proof checker", "theorem prover", "formal verification", "webassembly", "wasm", "canvas animation", "playground", "compiler", "v0.66.0", "real footage", "tech demo", "23 Dec 2026"];
const asChaptersText = (list) => list.map(([t, l]) => `${t} ${l}`).join("\n");

const velithBase = {
  categoryId: "28", categoryName: "Science & Technology", defaultLanguage: "en", privacyStatus: "unlisted", madeForKids: false,
  tags: velithTags, links: { repo: REPO_V, release: REL_V, live: SITE_V },
  versions: {
    filmed: "Velith v0.66.0",
    releaseTag: ev.releaseTag, releaseUrl: ev.releaseUrl, versionLine: ev.versionLine,
    prove: { theoremCount: ev.prove.theoremCount, stepCount: ev.prove.stepCount, checkerMs, kernelMs, exit: ev.prove.exit, summaryLine: proveSummary },
    explain: { mathClaims: claimMath, mathTheorems: claimMathT, demoClaims: claimDemo, demoTheorems: claimDemoT, total: ev.explain.claimsTotal, exit: ev.explain.exit, staleExit: ev.stale.exit, staleError: "error[P012] on description sum_to" },
    playground: { compileMs: +pgCompile, runMs: +pgRun, lines: +pgLines, wasmBytes: +pgWasm, status: pgText, preset: "Map and Set" },
  },
};
const velithH = {
  ...velithBase,
  id: "velith-v0.66.0-horizontal", orientation: "horizontal",
  title: "Velith v0.66.0 — draw it, prove it: live canvas, playground + 18-theorem checker",
  description: `${velithCommon}\n\nChapters\n${asChaptersText(velithHChapters)}\n\nFiles in this upload: velith-v0.66.0-horizontal-1080p.mp4 (1920x1080, 30 fps, 1:16.5).`,
  videoFile: "velith-v0.66.0-horizontal-1080p.mp4", thumbnailFile: "thumbnail.png",
  durationSeconds: 76.5, width: 1920, height: 1080, fps: 30, chapters: velithHChapters.map(([t, label]) => ({ time: t, label })),
};
const velithV = {
  ...velithBase,
  id: "velith-v0.66.0-vertical", orientation: "vertical",
  title: "Velith v0.66.0 — Draw it. Prove it. #shorts",
  description: `${velithCommon}\n\nVertical cut, 1080x1920. Chapters\n${asChaptersText(velithVChapters)}\n\nFiles in this upload: velith-v0.66.0-vertical-1080x1920.mp4 (1080x1920, 30 fps, 1:19.0).`,
  videoFile: "velith-v0.66.0-vertical-1080x1920.mp4", thumbnailFile: "thumbnail.png",
  durationSeconds: 79.0, width: 1080, height: 1920, fps: 30, chapters: velithVChapters.map(([t, label]) => ({ time: t, label })),
};

const toolsCommon = `Real renders from two opencodepers 3D tools: Gouge v1.10.0 (sculpting tens of millions of polygons with sparse voxels) and OpenEmber v0.28.0 (volumetric fluid simulation and rendering). No stock footage, no AI-generated images: every frame comes from a real tool run.

Filmed versions:
Gouge v1.10.0 — repo: ${REPO_G} — release: ${REL_G}
OpenEmber v0.28.0 — repo: ${REPO_O} — release: ${REL_O}

What you see:
- Gouge: a base head (gouge new --shape head --res 224) plus 11 real brush stroke groups from the repo's examples/strokes/stone.json, applied with gouge brush. Five real clay renders at 800x800: the head grows from ${fmt(st[0].triangles)} triangles (0/11 stroke groups) to ${fmt(st[1].triangles)} (3/11), ${fmt(st[2].triangles)} (6/11), ${fmt(st[3].triangles)} (9/11) and ${fmt(st[4].triangles)} triangles (11/11). Final: ${fmt(fin.vertices)} vertices, ${fmt(fin.activeBlocks)} active sparse blocks, resolution 224 (voxel 0.446 mm).
- Gouge turntable and bakes: a 48-frame 800x800 clay turntable rendered from the final sculpt, plus 512x512 normal and ambient-occlusion bakes from the same real sculpt.
- OpenEmber: the fireball-64.ember project simulated and rendered on a 64-cubed grid at 60 project fps: 1 substep, ${oe.pressureIterations} pressure iterations, buoyancy ${oe.buoyancy}, vorticity confinement ${oe.vorticityConfinement}, turbulence ${oe.turbulence}, fuel 2.4, temperature 3.2, emitter duration 0.11 s. Node graph saved by the tool: Simulation, Shape, Emitter 1, Render. The run produced 60 real PNG frames (fireball_0018.png through fireball_0077.png) at 800x450.

How it was run on this machine: Gouge is the official v1.10.0 Linux binary. The official OpenEmber v0.28.0 Linux binary needs GLIBC 2.43 and this VM has 2.39, so openember-cli was built from the v0.28.0 source with Rust 1.95.0 and rendered on lavapipe (CPU Vulkan 25.2.8).

Playback notes: the OpenEmber shot loops the bright burn frames 18-47 (of 60 captured frames) at 30 fps, which is 0.5x speed, ping-pong; the contact sheet shows real frames 20, 35, 50 and 65. It is not the full 60-frame sequence played linearly. Gouge stages are real separate renders from the same stroke sequence. Music is generated in-studio from sine and triangle waves (no third-party audio). No voiceover.`;

const toolsHChapters = [
  ["0:00", "Sculpt. Burn. Render."],
  ["0:04", "Gouge: base head to 574,696 triangles"],
  ["0:17", "Gouge: 48-frame turntable and baked maps"],
  ["0:25", "OpenEmber: a 64-cubed fireball"],
  ["0:37", "OpenEmber: 60 frames, four real nodes"],
  ["0:45", "Links and real-render notes"],
];
const toolsVChapters = [
  ["0:00", "Sculpt. Burn. Render."],
  ["0:04", "Gouge: base head to 574,696 triangles"],
  ["0:17", "Gouge: 48-frame turntable and baked maps"],
  ["0:25", "OpenEmber: a 64-cubed fireball"],
  ["0:38", "OpenEmber: 60 frames, four real nodes"],
  ["0:46", "Links and real-render notes"],
];
const toolsTags = ["gouge", "openember", "opencodepers", "3d sculpting", "voxel sculpting", "sparse voxels", "fluid simulation", "fire simulation", "smoke simulation", "volumetric rendering", "vfx", "rust", "vulkan", "3d art", "render", "tech demo"];
const toolsBase = {
  categoryId: "28", categoryName: "Science & Technology", defaultLanguage: "en", privacyStatus: "unlisted", madeForKids: false,
  tags: toolsTags,
  links: { gougeRepo: REPO_G, gougeRelease: REL_G, openemberRepo: REPO_O, openemberRelease: REL_O },
  versions: {
    filmed: "Gouge v1.10.0 + OpenEmber v0.28.0",
    gouge: { version: ts.tools.gouge.version, release: ts.tools.gouge.release, releaseUrl: ts.tools.gouge.url, binary: "official v1.10.0 Linux binary", final: { triangles: fin.triangles, vertices: fin.vertices, activeBlocks: fin.activeBlocks, resolution: fin.resolution, voxelSizeMm: +fin.voxelSizeMm.toFixed(3) }, stages: st.map((s, i) => ({ index: i, strokeCount: s.strokeCount, totalStrokes: s.totalStrokes, triangles: s.triangles, vertices: s.vertices, activeBlocks: s.activeBlocks })), turntableFrames: ts.gougeTurntable.frameCount, bakes: ["normal 512x512", "ao 512x512"] },
    openember: { version: ts.tools.openember.version, release: ts.tools.openember.release, releaseUrl: ts.tools.openember.url, build: "built from v0.28.0 source with Rust 1.95.0; rendered on lavapipe CPU Vulkan 25.2.8 (official binary needs GLIBC 2.43)", grid: oe.gridResolution, projectFps: oe.frameRate, pressureIterations: oe.pressureIterations, emitterDurationSeconds: 0.11, grid3: "64x64x64", frameStart: oe.frameStart, frameEnd: oe.frameEnd, frameCount: oe.frameCount, width: oe.width, height: oe.height, loopFrames: "18-47 (of 60 captured frames) at 0.5x ping-pong" },
  },
};
const toolsH = {
  ...toolsBase,
  id: "gouge-openember-horizontal", orientation: "horizontal",
  title: "Sculpt 574,696 triangles + render a 64-cubed fireball — Gouge v1.10.0 & OpenEmber v0.28.0",
  description: `${toolsCommon}\n\nChapters\n${asChaptersText(toolsHChapters)}\n\nFiles in this upload: gouge-openember-horizontal-1080p.mp4 (1920x1080, 30 fps, 0:52.5).`,
  videoFile: "gouge-openember-horizontal-1080p.mp4", thumbnailFile: "thumbnail.png",
  durationSeconds: 52.5, width: 1920, height: 1080, fps: 30, chapters: toolsHChapters.map(([t, label]) => ({ time: t, label })),
};
const toolsV = {
  ...toolsBase,
  id: "gouge-openember-vertical", orientation: "vertical",
  title: "Sculpt. Burn. Render. — Gouge + OpenEmber #shorts",
  description: `${toolsCommon}\n\nVertical cut, 1080x1920. Chapters\n${asChaptersText(toolsVChapters)}\n\nFiles in this upload: gouge-openember-vertical-1080x1920.mp4 (1080x1920, 30 fps, 0:53.5).`,
  videoFile: "gouge-openember-vertical-1080x1920.mp4", thumbnailFile: "thumbnail.png",
  durationSeconds: 53.5, width: 1080, height: 1920, fps: 30, chapters: toolsVChapters.map(([t, label]) => ({ time: t, label })),
};

function listingMd(L, meta) {
  return `# YouTube listing — ${L.title}

- **Video ID:** \`${L.id}\`
- **Orientation / cut:** ${L.orientation}
- **Video file:** \`${L.videoFile}\` (${L.width}x${L.height}, ${L.fps} fps, ${L.durationSeconds.toFixed(1)} s)
- **Thumbnail:** \`${L.thumbnailFile}\` (1280x720 PNG, made from Primer HTML/CSS scene \`${meta.thumbScene}\`)
- **Category:** ${L.categoryName} (id ${L.categoryId}) · **Language:** ${L.defaultLanguage} · **Made for kids:** no
- **Suggested visibility:** \`${L.privacyStatus}\` (review first, then set public in YouTube Studio or pass \`--privacy public\` to the upload script)
- **Tags (${L.tags.length}, ${L.tags.join(",").length}/500 chars):** ${L.tags.join(", ")}

## Title

\`\`\`
${L.title}
\`\`\`

## Description (copy everything inside the block, without the fences)

\`\`\`text
${L.description}
\`\`\`

## Chapters

| Time | Chapter |
| --- | --- |
${L.chapters.map((c) => `| ${c.time} | ${c.label} |`).join("\n")}

## Sources filmed (exact versions)

${meta.versionsText}

## Files

${meta.filesText}

## Upload

The channel's Google account (\`cudic.games@gmail.com\`) is locked, so nothing was uploaded. When the account is back, export the saved OAuth sign-in to a token file (see \`README.md\`) and run one command:

\`\`\`bash
node scripts/upload-youtube.mjs --listing ${meta.listingJsonPath} --credentials ~/.config/opencodepers-studio/youtube-token.json
\`\`\`

Add \`--dry-run\` to validate the listing and files without touching YouTube. Add \`--privacy public\` only after reviewing at \`--privacy unlisted\`.

## Truthfulness notes

${meta.notes.map((n) => `- ${n}`).join("\n")}
`;
}

function writeListing(L, dir, meta) {
  ensureDir(path.join(OUT, dir));
  writeJSON(path.join(OUT, dir, `listing.${L.orientation}.json`), L);
  writeText(path.join(OUT, dir, `listing.${L.orientation}.md`), listingMd(L, meta));
}

const v1meta = {
  thumbScene: "scenes/thumb-velith.html",
  listingJsonPath: "out/video-1-velith/listing.horizontal.json",
  versionsText: `- Velith **v0.66.0** (release tag \`v0.66.0\`, ${ev.releaseUrl}); \`velith --version\` printed \`${ev.versionLine}\` from the release tarball.\n- Live site filmed at https://opencodepers.github.io/velith/ (flow.html, orbit.html, mobile flow.html, playground.html).\n- Proof run on this capture: ${proveSummary} (exit 0).\n- Explain run: ${claimMath} + ${claimDemo} = ${ev.explain.claimsTotal} claims, exit 0; edited-copy stale test: exit 1, \`error[P012]\` on \`description sum_to\`.`,
  filesText: `- \`velith-v0.66.0-horizontal-1080p.mp4\` — 1920x1080, 30 fps, 76.5 s\n- \`velith-v0.66.0-vertical-1080x1920.mp4\` — 1080x1920, 30 fps, 79.0 s\n- \`thumbnail.png\` — 1280x720\n- \`listing.horizontal.md\` / \`.json\`, \`listing.vertical.md\` / \`.json\`\n- \`velith-v0.66.0-horizontal-1080p.wav\`, \`velith-v0.66.0-vertical-1080x1920.wav\` — original generated audio stems (in-studio synth)\n- Source scenes: \`scenes/velith-horizontal.html\`, \`scenes/velith-vertical.html\`, \`scenes/thumb-velith.html\`; captures under \`captures/velith/\` and \`clips/velith-*\`.`,
  notes: [
    "Real captures only: Playwright/CDP screen capture of the live site plus a real PTY transcript from the installed v0.66.0 release tarball; no stock footage, no AI images.",
    "The two desktop flow.html shots (hook and Flow field section) are zoomed into the real canvas and played at 0.5x slow motion; the pointer ring follows the recorded real pointer path at the same slowed time. The 390x844 mobile clip is real-time 30 fps. This is stated on screen in the badge and caption notes.",
    `Numbers on screen come from this capture: playground ${pgText}; prove ${proveSummary}; explain ${claimMath}+${claimDemo} claims. Timings vary per run.`,
    "Terminal lines are paced for readability (0.17 s per prove line, 0.24 s per explain line) in real output order; the summary line and error line are shown verbatim.",
    "Proof scope is limited to 18 theorems over Nat and List<Nat>; it is not a compiler-correctness, overflow, memory-safety, concurrency or sorting proof.",
    "The stale-claim test edits one doc comment for sum_to in a copy of the explanation file; repo sources are not modified.",
    "Music is generated from scratch in-studio (sine/triangle synthesis); no third-party audio. No voiceover.",
    "The two cuts share the same title/description text except the title on the vertical cut adds #shorts and the chapters follow that cut's timings.",
  ],
};
const v2meta = {
  thumbScene: "scenes/thumb-tools.html",
  listingJsonPath: "out/video-2-3d-tools/listing.horizontal.json",
  versionsText: `- **Gouge v1.10.0** — official Linux binary, \`gouge 1.10.0\` (${REL_G}).\n- **OpenEmber v0.28.0** — \`openember-cli 0.28.0\` built from the v0.28.0 source with Rust 1.95.0, rendered on lavapipe CPU Vulkan 25.2.8 (${REL_O}). The official binary needs GLIBC 2.43; this VM has 2.39.`,
  filesText: `- \`gouge-openember-horizontal-1080p.mp4\` — 1920x1080, 30 fps, 52.5 s\n- \`gouge-openember-vertical-1080x1920.mp4\` — 1080x1920, 30 fps, 53.5 s\n- \`thumbnail.png\` — 1280x720\n- \`listing.horizontal.md\` / \`.json\`, \`listing.vertical.md\` / \`.json\`\n- \`gouge-openember-horizontal-1080p.wav\`, \`gouge-openember-vertical-1080x1920.wav\` — original generated audio stems (in-studio synth)\n- Source scenes: \`scenes/tools-horizontal.html\`, \`scenes/tools-vertical.html\`, \`scenes/thumb-tools.html\`; captures under \`captures/tools/\` and \`clips/gouge-*\`, \`clips/openember-fireball/\`.`,
  notes: [
    "Real renders only: every Gouge frame is a PNG rendered by the official Gouge v1.10.0 binary; every OpenEmber frame is a PNG rendered by openember-cli v0.28.0 built from source on this VM; no stock footage, no AI images.",
    "Gouge sculpt: base head plus 11 real stroke groups from the repo's examples/strokes/stone.json. It is a reproducible stroke-spec sculpt, not a hand-sculpted artwork. Triangle/vertex/block counts are read from the tool's own stage output.",
    `OpenEmber fireball-64.ember: 64x64x64 grid, 60 project fps, ${oe.pressureIterations} pressure iterations, emitter duration 0.11 s. The run produced ${oe.frameCount} PNG frames, ${oe.frameStart}..${oe.frameEnd}, at ${oe.width}x${oe.height}.`,
    "OpenEmber playback in the video loops the bright burn frames 18-47 at 30 fps = 0.5x speed (ping-pong); it is not the full 60-frame run played linearly. The contact sheet shows real frames 20, 35, 50 and 65.",
    "Gouge stages are real separate renders of the same sculpt after 0, 3, 6, 9 and 11 stroke groups, shown as crossfaded stills; the turntable is 48 real frames played at 30 fps with the last frame held across the 3.23 s clip.",
    "Music is generated from scratch in-studio (sine/triangle synthesis); no third-party audio. No voiceover.",
    "The two cuts share the same description text; the vertical title adds #shorts and the chapters follow that cut's timings.",
  ],
};

writeListing(velithH, "video-1-velith", v1meta);
writeListing(velithV, "video-1-velith", { ...v1meta, listingJsonPath: "out/video-1-velith/listing.vertical.json" });
writeListing(toolsH, "video-2-3d-tools", v2meta);
writeListing(toolsV, "video-2-3d-tools", { ...v2meta, listingJsonPath: "out/video-2-3d-tools/listing.vertical.json" });
console.log("listings written:", ["video-1-velith/listing.horizontal.md", "video-1-velith/listing.vertical.md", "video-2-3d-tools/listing.horizontal.md", "video-2-3d-tools/listing.vertical.md"].join(", "));
