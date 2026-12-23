// Preview server for videos.html and the studio outputs (Range-capable, binds 0.0.0.0).
// Usage: node scripts/serve.mjs [port]   (default 4173; env PORT overrides)
import { ROOT, startStaticServer } from "./lib/studio.mjs";
const port = Number(process.argv[2] || process.env.PORT || 4173);
const srv = await startStaticServer(ROOT, port, "0.0.0.0");
console.log(`studio preview: http://localhost:${srv.port}/videos.html  (root ${ROOT}, bound 0.0.0.0:${srv.port})`);
process.on("SIGTERM", async () => { await srv.close(); process.exit(0); });
process.on("SIGINT", async () => { await srv.close(); process.exit(0); });
