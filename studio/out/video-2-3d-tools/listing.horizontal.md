# YouTube listing — Sculpt 574,696 triangles + render a 64-cubed fireball — Gouge v1.10.0 & OpenEmber v0.28.0

- **Video ID:** `gouge-openember-horizontal`
- **Orientation / cut:** horizontal
- **Video file:** `gouge-openember-horizontal-1080p.mp4` (1920x1080, 30 fps, 52.5 s)
- **Thumbnail:** `thumbnail.png` (1280x720 PNG, made from Primer HTML/CSS scene `scenes/thumb-tools.html`)
- **Category:** Science & Technology (id 28) · **Language:** en · **Made for kids:** no
- **Suggested visibility:** `unlisted` (review first, then set public in YouTube Studio or pass `--privacy public` to the upload script)
- **Tags (16, 182/500 chars):** gouge, openember, opencodepers, 3d sculpting, voxel sculpting, sparse voxels, fluid simulation, fire simulation, smoke simulation, volumetric rendering, vfx, rust, vulkan, 3d art, render, tech demo

## Title

```
Sculpt 574,696 triangles + render a 64-cubed fireball — Gouge v1.10.0 & OpenEmber v0.28.0
```

## Description (copy everything inside the block, without the fences)

```text
Real renders from two opencodepers 3D tools: Gouge v1.10.0 (sculpting tens of millions of polygons with sparse voxels) and OpenEmber v0.28.0 (volumetric fluid simulation and rendering). No stock footage, no AI-generated images: every frame comes from a real tool run.

Filmed versions:
Gouge v1.10.0 — repo: https://github.com/opencodepers/gouge — release: https://github.com/opencodepers/gouge/releases/tag/v1.10.0
OpenEmber v0.28.0 — repo: https://github.com/opencodepers/openember — release: https://github.com/opencodepers/openember/releases/tag/v0.28.0

What you see:
- Gouge: a base head (gouge new --shape head --res 224) plus 11 real brush stroke groups from the repo's examples/strokes/stone.json, applied with gouge brush. Five real clay renders at 800x800: the head grows from 571,224 triangles (0/11 stroke groups) to 571,264 (3/11), 574,700 (6/11), 574,700 (9/11) and 574,696 triangles (11/11). Final: 287,350 vertices, 7,180 active sparse blocks, resolution 224 (voxel 0.446 mm).
- Gouge turntable and bakes: a 48-frame 800x800 clay turntable rendered from the final sculpt, plus 512x512 normal and ambient-occlusion bakes from the same real sculpt.
- OpenEmber: the fireball-64.ember project simulated and rendered on a 64-cubed grid at 60 project fps: 1 substep, 12 pressure iterations, buoyancy 1, vorticity confinement 3, turbulence 0.85, fuel 2.4, temperature 3.2, emitter duration 0.11 s. Node graph saved by the tool: Simulation, Shape, Emitter 1, Render. The run produced 60 real PNG frames (fireball_0018.png through fireball_0077.png) at 800x450.

How it was run on this machine: Gouge is the official v1.10.0 Linux binary. The official OpenEmber v0.28.0 Linux binary needs GLIBC 2.43 and this VM has 2.39, so openember-cli was built from the v0.28.0 source with Rust 1.95.0 and rendered on lavapipe (CPU Vulkan 25.2.8).

Playback notes: the OpenEmber shot loops the bright burn frames 18-47 (of 60 captured frames) at 30 fps, which is 0.5x speed, ping-pong; the contact sheet shows real frames 20, 35, 50 and 65. It is not the full 60-frame sequence played linearly. Gouge stages are real separate renders from the same stroke sequence. Music is generated in-studio from sine and triangle waves (no third-party audio). No voiceover.

Chapters
0:00 Sculpt. Burn. Render.
0:04 Gouge: base head to 574,696 triangles
0:17 Gouge: 48-frame turntable and baked maps
0:25 OpenEmber: a 64-cubed fireball
0:37 OpenEmber: 60 frames, four real nodes
0:45 Links and real-render notes

Files in this upload: gouge-openember-horizontal-1080p.mp4 (1920x1080, 30 fps, 0:52.5).
```

## Chapters

| Time | Chapter |
| --- | --- |
| 0:00 | Sculpt. Burn. Render. |
| 0:04 | Gouge: base head to 574,696 triangles |
| 0:17 | Gouge: 48-frame turntable and baked maps |
| 0:25 | OpenEmber: a 64-cubed fireball |
| 0:37 | OpenEmber: 60 frames, four real nodes |
| 0:45 | Links and real-render notes |

## Sources filmed (exact versions)

- **Gouge v1.10.0** — official Linux binary, `gouge 1.10.0` (https://github.com/opencodepers/gouge/releases/tag/v1.10.0).
- **OpenEmber v0.28.0** — `openember-cli 0.28.0` built from the v0.28.0 source with Rust 1.95.0, rendered on lavapipe CPU Vulkan 25.2.8 (https://github.com/opencodepers/openember/releases/tag/v0.28.0). The official binary needs GLIBC 2.43; this VM has 2.39.

## Files

- `gouge-openember-horizontal-1080p.mp4` — 1920x1080, 30 fps, 52.5 s
- `gouge-openember-vertical-1080x1920.mp4` — 1080x1920, 30 fps, 53.5 s
- `thumbnail.png` — 1280x720
- `listing.horizontal.md` / `.json`, `listing.vertical.md` / `.json`
- `gouge-openember-horizontal-1080p.wav`, `gouge-openember-vertical-1080x1920.wav` — original generated audio stems (in-studio synth)
- Source scenes: `scenes/tools-horizontal.html`, `scenes/tools-vertical.html`, `scenes/thumb-tools.html`; captures under `captures/tools/` and `clips/gouge-*`, `clips/openember-fireball/`.

## Upload

The channel's Google account (`cudic.games@gmail.com`) is locked, so nothing was uploaded. When the account is back, export the saved OAuth sign-in to a token file (see `README.md`) and run one command:

```bash
node scripts/upload-youtube.mjs --listing out/video-2-3d-tools/listing.horizontal.json --credentials ~/.config/opencodepers-studio/youtube-token.json
```

Add `--dry-run` to validate the listing and files without touching YouTube. Add `--privacy public` only after reviewing at `--privacy unlisted`.

## Truthfulness notes

- Real renders only: every Gouge frame is a PNG rendered by the official Gouge v1.10.0 binary; every OpenEmber frame is a PNG rendered by openember-cli v0.28.0 built from source on this VM; no stock footage, no AI images.
- Gouge sculpt: base head plus 11 real stroke groups from the repo's examples/strokes/stone.json. It is a reproducible stroke-spec sculpt, not a hand-sculpted artwork. Triangle/vertex/block counts are read from the tool's own stage output.
- OpenEmber fireball-64.ember: 64x64x64 grid, 60 project fps, 12 pressure iterations, emitter duration 0.11 s. The run produced 60 PNG frames, 18..77, at 800x450.
- OpenEmber playback in the video loops the bright burn frames 18-47 at 30 fps = 0.5x speed (ping-pong); it is not the full 60-frame run played linearly. The contact sheet shows real frames 20, 35, 50 and 65.
- Gouge stages are real separate renders of the same sculpt after 0, 3, 6, 9 and 11 stroke groups, shown as crossfaded stills; the turntable is 48 real frames played at 30 fps with the last frame held across the 3.23 s clip.
- Music is generated from scratch in-studio (sine/triangle synthesis); no third-party audio. No voiceover.
- The two cuts share the same description text; the vertical title adds #shorts and the chapters follow that cut's timings.
