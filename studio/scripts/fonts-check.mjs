// Fonts check: the vendored Primer stack must actually load Noto Sans + Noto Sans Mono in Chromium.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { ROOT, startStaticServer, launchBrowser, humanBytes } from "./lib/studio.mjs";

export async function fontsCheck() {
  const required = [
    ["assets/fonts/NotoSans.ttf", 100_000],
    ["assets/fonts/NotoSansMono.ttf", 50_000],
    ["assets/fonts.css", 100],
    ["assets/vendor/primer.css", 10_000],
    ["assets/vendor/primer-primitives-dark.css", 10_000],
  ];
  const files = [];
  for (const [rel, minBytes] of required) {
    const p = path.join(ROOT, rel);
    if (!fs.existsSync(p)) throw new Error(`fonts-check: missing ${rel}`);
    const st = fs.statSync(p);
    if (st.size < minBytes) throw new Error(`fonts-check: ${rel} is suspiciously small (${st.size} bytes)`);
    files.push({ rel, bytes: st.size, label: humanBytes(st.size) });
  }
  const srv = await startStaticServer(ROOT);
  const browser = await launchBrowser();
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    await page.goto(`${srv.url}/scenes/velith-horizontal.html`, { waitUntil: "load" });
    await page.waitForFunction(() => window.SCENE_READY === true || window.SCENE_ERROR, null, { timeout: 30000 });
    const res = await page.evaluate(async () => {
      await document.fonts.ready;
      // Force both families to load explicitly (CSS-connected faces stay "unloaded" until requested via the FontFaceSet API).
      await document.fonts.load('600 48px "Noto Sans"');
      await document.fonts.load('400 48px "Noto Sans Mono"');
      const faces = [...document.fonts].map((f) => ({ family: f.family.replace(/^["']|["']$/g, ""), weight: f.weight, status: f.status }));
      const loaded = [...new Set(faces.filter((f) => f.status === "loaded").map((f) => f.family))];
      const cv = document.createElement("canvas");
      const ctx = cv.getContext("2d");
      const sample = "Velith 0.66.0 — proved 18 theorems";
      ctx.font = '600 48px "Noto Sans"'; const wSans = ctx.measureText(sample).width;
      ctx.font = '600 48px "Noto Sans Mono"'; const wMono = ctx.measureText(sample).width;
      const bodyFont = getComputedStyle(document.body).fontFamily;
      return {
        loaded, faces: faces.length,
        checkSans: document.fonts.check('600 24px "Noto Sans"'),
        checkMono: document.fonts.check('600 24px "Noto Sans Mono"'),
        wSans: Math.round(wSans * 100) / 100, wMono: Math.round(wMono * 100) / 100, bodyFont,
        sceneError: window.SCENE_ERROR || null,
      };
    });
    await page.close();
    if (res.sceneError) throw new Error(`fonts-check: scene error ${res.sceneError}`);
    if (!res.loaded.includes("Noto Sans")) throw new Error(`fonts-check: Noto Sans did not load (loaded: ${res.loaded.join(", ")})`);
    if (!res.loaded.includes("Noto Sans Mono")) throw new Error(`fonts-check: Noto Sans Mono did not load (loaded: ${res.loaded.join(", ")})`);
    if (!res.checkSans || !res.checkMono) throw new Error("fonts-check: document.fonts.check failed for Noto Sans/Mono");
    if (!/Noto Sans/.test(res.bodyFont)) throw new Error(`fonts-check: body font stack is not Noto Sans: ${res.bodyFont}`);
    if (!(res.wSans > 100 && res.wMono > 100 && Math.abs(res.wSans - res.wMono) > 10)) {
      throw new Error(`fonts-check: measured widths look wrong (sans ${res.wSans}, mono ${res.wMono})`);
    }
    return { ok: true, files, ...res };
  } finally {
    await browser.close();
    await srv.close();
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const r = await fontsCheck();
    console.log(`fonts-check PASS: ${r.files.map((f) => `${f.rel} (${f.label})`).join(", ")}`);
    console.log(`  loaded in Chromium: ${r.loaded.join(", ")}; measured width sans=${r.wSans}px mono=${r.wMono}px for 48px sample`);
    console.log(`  body stack: ${r.bodyFont}`);
  } catch (e) {
    console.error("fonts-check FAIL:", e.message);
    process.exit(1);
  }
}
