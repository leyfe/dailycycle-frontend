// dev-server/start-dev.mjs
import { spawn } from "node:child_process";
import path from "node:path";

const api = spawn(process.execPath, ["dev-server/server.mjs"], {
  stdio: "inherit",
});

const viteBin = path.resolve("node_modules/vite/bin/vite.js");
const vite = spawn(process.execPath, [viteBin, "--host"], {
  stdio: "inherit",
});

const shutdown = () => {
  api.kill();
  vite.kill();
  process.exit(0);
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
vite.on("exit", (code) => {
  api.kill();
  process.exit(code ?? 0);
});
