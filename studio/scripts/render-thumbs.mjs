// Render the two 1280x720 YouTube thumbnails from the Primer HTML scenes.
import path from "node:path";
import { ROOT, OUT, startStaticServer, launchBrowser, ensureDir, ffprobe, assertNotBlank } from "./lib/studio.mjs";
import { openScene, snapshotAt } from "./lib/player.mjs";

const jobs = [
  { scene: "scenes/thumb-velith.html", out: path.join(OUT, "video-1-velith", "thumbnail.png") },
  { scene: "scenes/thumb-tools.html", out: path.join(OUT, "video-2-3d-tools", "thumbnail.png") },
];
const srv = await startStaticServer(ROOT);
const browser = await launchBrowser();
try {
  for (const job of jobs) {
    ensureDir(path.dirname(job.out));
    const { ctx, page } = await openScene(browser, srv.url, job.scene, 1280, 720);
    await snapshotAt(page, 0, job.out, "png");
    await ctx.close();
    assertNotBlank(job.out, "thumbnail " + job.scene);
    const st = ffprobe(job.out).streams[0];
    if (st.width !== 1280 || st.height !== 720) throw new Error(`thumbnail ${job.out} is ${st.width}x${st.height}, expected 1280x720`);
    console.log(`thumbnail ${job.out}: ${st.width}x${st.height}`);
  }
} finally {
  await browser.close();
  await srv.close();
}
