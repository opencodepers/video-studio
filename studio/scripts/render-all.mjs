// Run the complete render step: both videos (4 MP4 cuts) + both thumbnails.
import path from "node:path";
import { spawnSync } from "node:child_process";
import { ROOT } from "./lib/studio.mjs";

const steps = [
  ["node", ["scripts/render-velith.mjs"]],
  ["node", ["scripts/render-3d.mjs"]],
  ["node", ["scripts/render-thumbs.mjs"]],
];
for (const [cmd, args] of steps) {
  console.log(`\n=== ${cmd} ${args.join(" ")} ===`);
  const r = spawnSync(cmd, args, { cwd: ROOT, stdio: "inherit" });
  if (r.status !== 0) { console.error(`step failed: ${cmd} ${args.join(" ")} (exit ${r.status})`); process.exit(r.status || 1); }
}
console.log("\nrender-all complete.");
