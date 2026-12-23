# opencodepers video studio

A repeatable studio that turns real runs of opencodepers apps into finished YouTube videos in GitHub Primer style.
Everything here is built from **real captures / real renders** of the apps: no stock footage, no fake UI, no invented numbers, no AI-generated product images. Music is generated from scratch in-studio (sine/triangle synthesis).

Two videos are produced, each as a horizontal 1920×1080 cut and a vertical 1080×1920 cut, 30 fps H.264 + AAC MP4:

| Video | Versions filmed | Length | Files |
| --- | --- | --- | --- |
| 1. Velith — Draw it. Prove it. | Velith **v0.66.0** | 1:16.5 horizontal · 1:19.0 vertical | `out/video-1-velith/` |
| 2. 3D tools — Sculpt. Burn. Render. | Gouge **v1.10.0** + OpenEmber **v0.28.0** | 0:52.5 horizontal · 0:53.5 vertical | `out/video-2-3d-tools/` |

Run `npm run serve` (binds `0.0.0.0:4173`) and open `http://localhost:4173/videos.html` to watch the MP4s, open the thumbnails and jump to the listings. (`scripts/serve.mjs` uses the Range-capable static server in `scripts/lib/studio.mjs`, so seeking works.) `videos.json` is the same index in machine-readable form.

## Public now

- **Watch page:** <https://opencodepers.github.io/studio/watch.html> — plays all four cuts from the public release URLs, shows both thumbnails and the full listing text. It uses the vendored Primer CSS, a dark/light theme toggle, custom scrollbars, and works at 390 px wide. Source: `watch.html` (built by `scripts/build-watch.mjs`). The hosted copy lives in `opencodepers/opencodepers.github.io` under `studio/` (`watch.html` + `assets/`).
- **Release assets:** <https://github.com/opencodepers/video-studio/releases/tag/videos-2026-12-23> — 14 files, 38.07 MiB (four MP4s, two thumbnails, four listing `.md` and four listing `.json`). URL manifest: `out/release-assets.json`.
- **Publish plan:** [PUBLISH.md](PUBLISH.md) — ten-minute plain steps, exact copy for each account, Bluesky/Mastodon post text, and YouTube/TikTok marked WAITING on the locked Google account.

**YouTube upload status:** not uploaded. The channel's Google account (`cudic.games@gmail.com`) is locked and its sign-in expired; no sign-in was attempted. The MP4s, thumbnails and listing files are final and already public on the release and watch page. `scripts/upload-youtube.mjs` uploads a cut in one command once a saved OAuth sign-in is available (see [Upload](#upload-to-youtube)).

---

## What the videos actually show

### Video 1 — Velith v0.66.0 (released 23 Dec 2026)

Sources: live site `https://opencodepers.github.io/velith/` and the official `v0.66.0` release tarball (`vendor/velith-release/velith-v0.66.0.tar.gz`, installed at `tools/velith-home/.velith/bin/velith`).

- **Hook** — real `flow.html` canvas frames with a real pointer pull, zoomed to the canvas at 0.5× slow motion (disclosed on screen); title over the live capture.
- **Flow field** (`flow.html`, 1440×810) — real Playwright mouse movement recorded as a pointer path and replayed over the real capture: *156 particles* drawn on a 2D canvas; v0.66 writes particle lists in place with list element assignment. The desktop flow shots (hook and Flow field section) zoom into the real canvas and play at **0.5× slow motion** so the particles are readable; this is disclosed in the on-screen badge and caption. The 390×844 mobile clip is real-time 30 fps.
- **Orbit** (`orbit.html`, new in v0.66) — pointer-driven wireframe cube (8 vertices) plus a 96-point surface cloud; `orbit.wasm` built in Velith.
- **Mobile** — the same `flow.html` at its native 390×844 viewport (195 real frames), shown inside a phone frame; pointer replayed from the real touch/mouse input.
- **Playground** (`playground.html`) — the **Map and Set** preset is selected, then Run is clicked with a real click. This capture's page status: `Compile 38 ms · Run 2 ms · 15 lines · Wasm 12279 B` (timings vary per run; the video says so).
- **`velith prove`** — real PTY run of the installed v0.66.0 tarball: `velith prove stdlib/mathproof.vel demos/mathx.vel` → `checked 18 theorem(s), 180 step(s); checker 306.9 ms, kernel compile 493.0 ms`, exit 0. Lines are paced for readability (0.17 s per line) in real output order; the summary line is verbatim.
- **`velith explain --check`** — real PTY run: `227 claims, 16 theorem(s)` + `21 claims, 2 theorem(s)` = 248 claims, exit 0. A second run on a copy where one doc comment (`description sum_to`) was edited names the stale claim and exits 1 with `error[P012]`; the error line and file location (`demos/mathx.explain.txt:49:1`) are real output.
- **End card** — repo, release tag and live URLs, proof scope stated plainly, and the real output lines used.

**Proof scope (on screen and in the listing):** the 18 theorems are over `Nat` and `List<Nat>` (append, reverse, add, map, sum, mul). This is **not** a compiler-correctness, overflow, memory-safety, concurrency or sorting proof.

### Video 2 — Gouge v1.10.0 + OpenEmber v0.28.0

- **Gouge** — official v1.10.0 Linux binary (`vendor/3d-release/gouge/gouge`). A base head (`gouge new --shape head --res 224`) plus the repo's `examples/strokes/stone.json` (11 real brush stroke groups) applied with `gouge brush`. Five real `gouge render` clay PNGs at 800×800:
  - 0/11 strokes → 571,224 triangles (285,614 vertices, 6,988 blocks)
  - 3/11 → 571,264 triangles
  - 6/11 → 574,700 triangles
  - 9/11 → 574,700 triangles
  - 11/11 → **574,696 triangles, 287,350 vertices, 7,180 active sparse blocks**, resolution 224, voxel 0.446 mm
  - a 48-frame 800×800 turntable from the same sculpt and 512×512 normal + AO bakes from the same run.
  - The sculpt is a reproducible stroke-spec sculpt, not a hand-sculpted artwork; the video says "real sculpt stages" and the listing says so too.
- **OpenEmber** — `openember-cli 0.28.0`. The official v0.28.0 Linux binary needs GLIBC 2.43; this VM has 2.39, so the CLI was built from the v0.28.0 source with Rust 1.95.0 and rendered on lavapipe (CPU Vulkan 25.2.8). `fireball-64.ember` (saved by 0.28.0) runs on a **64³ grid, 60 project fps**, 1 substep, 12 pressure iterations, buoyancy 1, vorticity 3, turbulence 0.85, emitter duration 0.11 s, fuel 2.4, temp 3.2, nodes **Simulation → Shape → Emitter 1 → Render**. The run produced **60 real PNG frames** (`fireball_0018.png` … `fireball_0077.png`) at 800×450.
- **Playback honesty** — the main OpenEmber shots loop the bright burn frames 18–47 at 30 fps = 0.5× speed, ping-pong; this is disclosed on screen and in the listing. The contact sheet shows real frames 20, 35, 50, 65. It is not the full 60-frame sequence played linearly.

---

## Layout

```
studio/
  scenes/                 Primer HTML/CSS scenes (deterministic window.renderAt(t))
    velith-horizontal.html  velith-vertical.html  thumb-velith.html
    tools-horizontal.html   tools-vertical.html   thumb-tools.html
    studio.js             shared scene helpers (frames, pointer replay, terminal rows, icons)
  assets/
    vendor/primer.css, primer-primitives-*.css   vendored Primer CSS 20.8.0 + @primer/primitives tokens
    vendor/primitives.css, octicons/             vendored icons (Octicons 30)
    fonts/NotoSans.ttf, NotoSansMono.ttf         local SIL OFL fonts (GitHub system stack on Linux)
    fonts.css, studio.css, scenes.css
  scripts/
    doctor.mjs            environment + asset presence check
    capture-velith.mjs    real site capture (flow desktop + 390 px mobile, orbit, playground) + PTY terminal runs
    capture-3d.mjs        Gouge stages/turntable/bakes + OpenEmber fireball frames
    pty-record.py         real PTY runner (records verbatim output + timing)
    lib/studio.mjs        static server (Range-capable), browser launch, ffprobe/ffmpeg helpers, clip normalisers
    lib/player.mjs        scene opener + renderer (CDP frames → ffmpeg) + `snap` CLI
    lib/audio.mjs         original synth score generator (writes WAV)
    render-velith.mjs     renders the two Velith MP4s
    render-3d.mjs         renders the two 3D tools MP4s
    render-thumbs.mjs     renders both 1280×720 thumbnail PNGs
    render-all.mjs        runs all of the above
    fonts-check.mjs       proves Noto Sans + Noto Sans Mono load in Chromium
    check.mjs             loud full check (see below) → out/check-report.json
    write-listings.mjs    generates the truthful listing .md/.json files from captured evidence
    write-videos-page.mjs generates videos.html + videos.json from the final files
    build-watch.mjs       generates watch.html from the listings and release-assets.json
    build-publish.mjs     generates PUBLISH.md from publish-template.md and the exact listings
    publish-template.md   plain-text template for PUBLISH.md (filled by build-publish.mjs)
    upload-youtube.mjs    one-command YouTube upload (Data API v3) with --dry-run
  captures/               raw captures: screenshots, frames, PTY transcripts, evidence.json, summaries
  clips/                  normalised 30 fps JPG-frame clips used by scenes (with clip.json + pointer paths)
  vendor/                 read-only releases: velith tarball, Gouge binary, source checkouts for reference
  tools/                  local toolchain bits: sysroot libs, fontconfig, vulkan lavapipe ICD, velith home
  out/                    deliverables (MP4s, WAV stems, thumbnails, listings, render-meta, check-report)
  watch.html              public watch page source (plays the four release MP4s)
  videos.html, videos.json, PUBLISH.md, README.md, package.json
```

## Requirements and setup

- **Node 24** (checked: v24.22.1) and npm packages in `package.json` (`playwright` 1.66.1, vendored Primer packages; `node_modules/` is not kept in checkpoints).
- **ffmpeg / ffprobe** — `scripts/lib/studio.mjs` looks on `PATH`, `~/tools/bin`, `~/.local/bin`. A static build lives in `~/tools/bin/ffmpeg` if `/usr/bin/ffmpeg` is absent.
- **Chromium** via Playwright (`npx playwright install chromium` if missing).
- **Rust 1.95.0** only needed to rebuild the OpenEmber CLI from source (`tools/`/home cargo); the built binary lives in the VM home.
- `runtimeEnv()` prepends `tools/sysroot` libs, `FONTCONFIG_FILE=tools/fontconfig/fonts.conf`, and the lavapipe Vulkan ICD so headless Chromium, Gouge and OpenEmber all run without system installs.

```bash
cd studio
npm install                      # only needed after a restore (node_modules is rebuilt)
npm run doctor                   # environment + assets; prints ok/MISS per item
npm run fonts                    # fonts check on its own
```

## Rebuilding end to end

```bash
npm run capture:velith           # real browser captures + real PTY terminal runs for Velith v0.66.0
npm run capture:3d               # Gouge v1.10.0 stages/turntable/bakes + OpenEmber v0.28.0 fireball frames
npm run render                   # 4 MP4 cuts + 2 thumbnails (about 10 minutes on this VM)
npm run listings                 # regenerate out/video-*/listing.*.md/.json from evidence
npm run videos                   # regenerate videos.html + videos.json
npm run watch                    # regenerate watch.html (uses out/release-assets.json)
npm run publish-plan             # regenerate PUBLISH.md from the exact listing JSON
npm run check                    # loud checks; writes out/check-report.json; exit 1 on failure
```

Render each cut separately when iterating: `node scripts/render-velith.mjs --h|--v`, `node scripts/render-3d.mjs --h|--v`, `node scripts/render-thumbs.mjs`.
Scene snapshots for design review: `node scripts/lib/player.mjs snap scenes/velith-vertical.html 1080 1920 8,33,65 /tmp/snap --jpeg`.

## How it works

1. **Capture (real apps).** `capture-velith.mjs` launches the real live site in Chromium (1440×810 for desktop, 390×844 for mobile), moves the real mouse with `page.mouse`, captures frames, and records pointer events relative to the viewport. For the playground it clicks the **Map and Set** preset and **Run**, and reads the page's own status line (`Compile … ms · Run … ms · … lines · Wasm … B`) and output. For the terminal it installs the release tarball, then `pty-record.py` runs the real binary in a PTY and saves verbatim output, exit codes and timings to `captures/velith/terminal/evidence.json` (clean explain run and an edited-copy stale-claim run; repo sources stay untouched because the edit is made in a copy).
2. **Capture (3D tools).** `capture-3d.mjs` drives Gouge: `gouge new --shape head --res 224`, then 5 real stages of the `stone.json` stroke groups via `gouge brush`, each rendered with `gouge render` (800×800 clay); then a 48-frame `gouge turntable` and `gouge bake` normal/AO maps. It reads triangle/vertex/block counts from the tool's own stage output. For OpenEmber it builds `openember-cli` v0.28.0 from source, opens the saved `fireball-64.ember` project, renders frames 18–77 at 800×450, and saves project/node values into `captures/tools/summary.json`.
3. **Clips.** Real captures are normalised into `clips/<id>/frames/f_00000.jpg` 30 fps clips with `clip.json` (and pointer event paths). Scenes never draw a fake app screen: they display these frames in Primer-framed browser/phone/terminal chrome with captions, fact cards, labels and timelines. Where a scene slows or loops real footage (Velith flow 0.5× slow motion and zoomed to the canvas; OpenEmber burn frames 18–47 at 0.5× ping-pong; Gouge turntable last-frame hold), the on-screen badge/caption and the listing say so.
4. **Scenes.** Each scene is static HTML/CSS using the vendored Primer CSS (`Box`, `Label`, `Timeline`, `CounterLabel`-style facts, Octicons) and `@primer/primitives` dark tokens. A single deterministic `window.renderAt(t)` places frames, pointer rings, captions, terminal rows and counters for any timestamp `t`; this is what makes the cuts repeatable.
5. **Render.** `scripts/lib/player.mjs` opens the scene at exact viewport size in Chromium, calls `renderAt(i/30)` per frame, awaits image decode, takes a CDP JPEG screenshot of the surface and pipes the frames to ffmpeg (`libx264`, CRF 17, `yuv420p`, 30 fps) together with the generated WAV score (`aac` 192 kb/s, 48 kHz stereo, `+faststart`). Original music comes from `scripts/lib/audio.mjs` (sine/triangle synth, no samples).
6. **Thumbnails.** `scenes/thumb-velith.html` and `scenes/thumb-tools.html` are 1280×720 Primer scenes using real captured frames/renders; `render-thumbs.mjs` snapshots them to `thumbnail.png` and asserts non-blank 1280×720.

## Checks (`npm run check`)

`scripts/check.mjs` fails loudly (exit 1) and writes `out/check-report.json`:

- **Fonts** — Noto Sans + Noto Sans Mono TTF/CSS present, actually loaded in Chromium, `document.fonts.check` true, canvas width differs between sans and mono.
- **Evidence consistency** — `velith 0.66.0`, release tag v0.66.0, prove 18 theorems / 180 steps and exact summary line with timings, explain 227+21 claims exit 0, stale run exit 1 with `error[P012]` on `sum_to`, playground status 38 ms / 2 ms / 15 lines / 12279 B, clip frame counts, Gouge stage numbers (571,224 → 571,264 → 574,700 → 574,700 → 574,696; 287,350 vertices; 7,180 blocks; 224 res; 48 turntable frames), OpenEmber 60 frames `0018..0077`, 64³ / 60 fps / 12 pressure iterations / 800×450. Scenes must contain these exact numbers and must not mention v0.65 or the old "100 ms" claim.
- **MP4 specs** — per cut: H.264 `yuv420p`, exact resolution, constant 30 fps, frame count = duration×30, AAC stereo 48 kHz, duration within 0.15 s, size > 2 MB.
- **Black frames** — `blackdetect=d=0.25:pix_th=0.06`: any black run ≥ 0.25 s fails. (Scene transitions are short crossfades through the dark page background, deliberately under the 0.25 s threshold.)
- **Silence / volume** — `silencedetect=noise=-50dB:d=1.0` (no silence ≥ 1 s), `volumedetect` mean in −34…−10 dB and peak below −0.1 dB.
- **Sampled frames** — 6–9 frames per video extracted across every chapter; each must be non-blank (`imageStats`: range/std thresholds). Frames from the final MP4s were also viewed by eye during production.
- **Typography / clipping** — loads every video scene headless at chapter times; on vertical cuts no body text below 22 px (excluding URL pills, tiny `3D` brand mark, code strips and terminal lines) — primary captions are 30–42 px, labels 27–29 px, which is ≈ 11–15 CSS px at a 390 px phone width; fails on any clipped text box or text outside the frame.
- **Listings / thumbnails / page** — all four listing JSON+MD pairs exist, titles 16–100 chars, descriptions > 200 chars with `0:00` chapters, a version string and repo links, 8+ tags under 500 joined chars, video + thumbnail paths exist, thumbnails are 1280×720, `videos.html` references every MP4, listing and thumbnail.

`npm run fonts` runs the font half alone. `node scripts/upload-youtube.mjs --listing <json> --dry-run` validates a listing for upload without network.

**Publishing checks (run separately from `check.mjs`, which stays offline):**

- All 14 public release URLs resolve in Chromium and return the exact local byte sizes.
- `watch.html` — local and hosted — plays all four cuts from the release URLs at real durations (1:16.5, 1:19.0, 0:52.5, 0:53.5), with both thumbnails loaded and no console errors at 390 px and 1440 px, in dark and light themes. No page text is clipped or outside the viewport.
- `scripts/build-publish.mjs` fails if any release asset name or byte size is missing from `PUBLISH.md`, if any social text is over its platform limit, or if an exact listing title, description edge or tag list does not appear in the file.
- To refresh the hosted page after `npm run watch`, copy `watch.html` and `assets/{vendor/primer.css, vendor/primer-primitives-dark.css, vendor/primer-primitives-light.css, fonts.css, fonts/NotoSans.ttf, fonts/NotoSansMono.ttf}` into `studio/` of `opencodepers/opencodepers.github.io` and push.

## Upload to YouTube

The account is locked, so no upload is attempted automatically. When a saved sign-in is available, export an OAuth token JSON for a Google account that owns the channel:

```json
{ "client_id": "…apps.googleusercontent.com", "client_secret": "…", "refresh_token": "…" }
```

Save it as `~/.config/opencodepers-studio/youtube-token.json` (or pass `--credentials <file>` or set `YOUTUBE_CREDENTIALS`). Do not commit it. Then one command per cut:

```bash
node scripts/upload-youtube.mjs --listing out/video-1-velith/listing.horizontal.json --dry-run     # validate only
node scripts/upload-youtube.mjs --listing out/video-1-velith/listing.horizontal.json              # uploads as "unlisted"
node scripts/upload-youtube.mjs --listing out/video-1-velith/listing.vertical.json
node scripts/upload-youtube.mjs --listing out/video-2-3d-tools/listing.horizontal.json
node scripts/upload-youtube.mjs --listing out/video-2-3d-tools/listing.vertical.json
```

The script refreshes the access token, starts a resumable upload with title, description, tags, category, language and privacy (default from the listing: `unlisted`), uploads the MP4, sets the thumbnail from `thumbnail.png`, and writes `upload-result.<orientation>.json` next to the listing. Use `--privacy public` (or change it in YouTube Studio after review) when ready. Review first: public visibility was not requested or tested.

## Known limits and gaps

- **Upload not done** — blocked by the locked Google account; everything else is final. The upload script's real network path (token refresh, resumable PUT, thumbnails.set) has not been exercised against YouTube; only `--dry-run` and static validation were run.
- **Velith proof scope** — 18 theorems over `Nat` and `List<Nat>` only; not compiler correctness, overflow, memory safety, concurrency or sorting.
- **Timings vary** — 306.9 ms checker / 493.0 ms kernel compile and 38 ms / 2 ms / 12279 B are from this capture; rerunning capture or the tool will produce different numbers, and `check.mjs` will fail until scenes/listings are regenerated to match.
- **Terminal pacing** — terminal lines are paced (0.17 s prove, 0.24 s explain) so they are readable; this is disclosed on screen and in the listings. The hook/summary/error lines are verbatim.
- **OpenEmber build** — official v0.28.0 binary requires GLIBC 2.43 (VM has 2.39); filmed with `openember-cli` built from v0.28.0 source with Rust 1.95.0 on lavapipe CPU Vulkan 25.2.8. This is disclosed on screen and in the listing.
- **OpenEmber playback** — bright burn frames 18–47 of 60 captured frames loop at 0.5× ping-pong; the full 60-frame run is not played linearly. The 60 PNGs and the project file are kept in `captures/tools/openember/`.
- **Gouge sculpt** — generated from the repo's `examples/strokes/stone.json` on a base head, so it is reproducible rather than hand-sculpted; stage renders are crossfaded stills and the 48-frame turntable holds its last frame at the end of the clip.
- **Other opencodepers tools** — Stream, Grove, Glaze, Muslin and Game Hub were not filmed; video 2 covers Gouge and OpenEmber as required ("at least").
- **Audio** — original generated synth score only; no voiceover. The score is intentionally simple (pads, plucks, soft pulse) and identical in structure per mood; WAV stems are kept beside the MP4s.
- **No YouTube metadata upload test** — chapters, tags and description limits are validated locally against YouTube's documented limits, not against the live API.
