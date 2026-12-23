# YouTube listing — Velith v0.66.0 — draw it, prove it: live canvas, playground + 18-theorem checker

- **Video ID:** `velith-v0.66.0-horizontal`
- **Orientation / cut:** horizontal
- **Video file:** `velith-v0.66.0-horizontal-1080p.mp4` (1920x1080, 30 fps, 76.5 s)
- **Thumbnail:** `thumbnail.png` (1280x720 PNG, made from Primer HTML/CSS scene `scenes/thumb-velith.html`)
- **Category:** Science & Technology (id 28) · **Language:** en · **Made for kids:** no
- **Suggested visibility:** `unlisted` (review first, then set public in YouTube Studio or pass `--privacy public` to the upload script)
- **Tags (15, 186/500 chars):** velith, opencodepers, programming language, proof checker, theorem prover, formal verification, webassembly, wasm, canvas animation, playground, compiler, v0.66.0, real footage, tech demo, 23 Dec 2026

## Title

```
Velith v0.66.0 — draw it, prove it: live canvas, playground + 18-theorem checker
```

## Description (copy everything inside the block, without the fences)

```text
Velith is a language for apps that draw and prove things. Every frame in this video is real footage of Velith v0.66.0 (released 23 Dec 2026): the live site drawing with a real pointer, the playground compiling and running a real Velith program in the browser, and the v0.66.0 release tarball running velith prove and velith explain --check in a terminal.

Filmed version: Velith v0.66.0
Repo: https://github.com/opencodepers/velith
Release: https://github.com/opencodepers/velith/releases/tag/v0.66.0
Live site: https://opencodepers.github.io/velith/

What you see:
- flow.html: 156 particles on a 2D canvas, driven by real mouse input (1440x810 viewport), then the same page at its native 390x844 mobile viewport. The two desktop flow shots zoom into the real canvas and play at 0.5x slow motion so the particles are readable; the 390x844 mobile clip plays at real-time 30 fps. Both disclosures are on screen.
- orbit.html (new in v0.66): a wireframe cube (8 vertices) and a 96-point surface cloud, with list element assignment updating each projection in place; pointer-driven rotation; orbit.wasm built in Velith.
- playground.html: the Map and Set preset was selected, then Run was clicked. The page reports: Compile 38 ms · Run 2 ms · 15 lines · Wasm 12279 B (this capture; timings and sizes can vary per run).
- velith prove stdlib/mathproof.vel demos/mathx.vel, installed from the v0.66.0 release tarball: checked 18 theorem(s), 180 step(s); checker 306.9 ms, kernel compile 493.0 ms. Exit 0. Checker 306.9 ms and kernel compile 493.0 ms are from this run and vary.
- velith explain --check: 227 claims (16 theorems) in stdlib/mathproof.explain.txt plus 21 claims (2 theorems) in demos/mathx.explain.txt, 248 claims total, exit 0. In a copy, one doc comment for sum_to was edited; the same check then named the stale claim and exited 1 with error[P012].

Proof scope, stated plainly: these 18 theorems are over Nat and List<Nat> (append, reverse, add, map, sum, mul). This is not a compiler-correctness, overflow, memory-safety, concurrency or sorting proof.

Footage notes: real screen captures of the live site and a real PTY transcript of the installed v0.66.0 tarball; no stock footage, no AI-generated images. Terminal output lines are paced for readability, in real output order. Music is generated in-studio from sine and triangle waves (no third-party audio). No voiceover.

Chapters
0:00 Draw it. Prove it.
0:05 Flow field, drawn every frame
0:14 Orbit wireframe, new in v0.66
0:20 The same page at 390 px
0:27 Playground: compile and run live
0:40 velith prove: 18 theorems, 180 steps
0:57 velith explain --check and the stale-claim test
1:10 Links and proof scope

Files in this upload: velith-v0.66.0-horizontal-1080p.mp4 (1920x1080, 30 fps, 1:16.5).
```

## Chapters

| Time | Chapter |
| --- | --- |
| 0:00 | Draw it. Prove it. |
| 0:05 | Flow field, drawn every frame |
| 0:14 | Orbit wireframe, new in v0.66 |
| 0:20 | The same page at 390 px |
| 0:27 | Playground: compile and run live |
| 0:40 | velith prove: 18 theorems, 180 steps |
| 0:57 | velith explain --check and the stale-claim test |
| 1:10 | Links and proof scope |

## Sources filmed (exact versions)

- Velith **v0.66.0** (release tag `v0.66.0`, https://github.com/opencodepers/velith/releases/tag/v0.66.0); `velith --version` printed `velith 0.66.0` from the release tarball.
- Live site filmed at https://opencodepers.github.io/velith/ (flow.html, orbit.html, mobile flow.html, playground.html).
- Proof run on this capture: checked 18 theorem(s), 180 step(s); checker 306.9 ms, kernel compile 493.0 ms (exit 0).
- Explain run: 227 + 21 = 248 claims, exit 0; edited-copy stale test: exit 1, `error[P012]` on `description sum_to`.

## Files

- `velith-v0.66.0-horizontal-1080p.mp4` — 1920x1080, 30 fps, 76.5 s
- `velith-v0.66.0-vertical-1080x1920.mp4` — 1080x1920, 30 fps, 79.0 s
- `thumbnail.png` — 1280x720
- `listing.horizontal.md` / `.json`, `listing.vertical.md` / `.json`
- `velith-v0.66.0-horizontal-1080p.wav`, `velith-v0.66.0-vertical-1080x1920.wav` — original generated audio stems (in-studio synth)
- Source scenes: `scenes/velith-horizontal.html`, `scenes/velith-vertical.html`, `scenes/thumb-velith.html`; captures under `captures/velith/` and `clips/velith-*`.

## Upload

The channel's Google account (`cudic.games@gmail.com`) is locked, so nothing was uploaded. When the account is back, export the saved OAuth sign-in to a token file (see `README.md`) and run one command:

```bash
node scripts/upload-youtube.mjs --listing out/video-1-velith/listing.horizontal.json --credentials ~/.config/opencodepers-studio/youtube-token.json
```

Add `--dry-run` to validate the listing and files without touching YouTube. Add `--privacy public` only after reviewing at `--privacy unlisted`.

## Truthfulness notes

- Real captures only: Playwright/CDP screen capture of the live site plus a real PTY transcript from the installed v0.66.0 release tarball; no stock footage, no AI images.
- The two desktop flow.html shots (hook and Flow field section) are zoomed into the real canvas and played at 0.5x slow motion; the pointer ring follows the recorded real pointer path at the same slowed time. The 390x844 mobile clip is real-time 30 fps. This is stated on screen in the badge and caption notes.
- Numbers on screen come from this capture: playground Compile 38 ms · Run 2 ms · 15 lines · Wasm 12279 B; prove checked 18 theorem(s), 180 step(s); checker 306.9 ms, kernel compile 493.0 ms; explain 227+21 claims. Timings vary per run.
- Terminal lines are paced for readability (0.17 s per prove line, 0.24 s per explain line) in real output order; the summary line and error line are shown verbatim.
- Proof scope is limited to 18 theorems over Nat and List<Nat>; it is not a compiler-correctness, overflow, memory-safety, concurrency or sorting proof.
- The stale-claim test edits one doc comment for sum_to in a copy of the explanation file; repo sources are not modified.
- Music is generated from scratch in-studio (sine/triangle synthesis); no third-party audio. No voiceover.
- The two cuts share the same title/description text except the title on the vertical cut adds #shorts and the chapters follow that cut's timings.
