/**
 * Legacy standalone dev script (no Electron).
 * Starts the API server and Vite together in the terminal.
 * For the full Electron experience, use: npm run dev
 */
import { spawn } from "node:child_process";

const children = [
  spawn(process.execPath, ["server/index.mjs"], { stdio: "inherit" }),
  spawn(process.execPath, ["node_modules/vite/bin/vite.js", "--port", "3000"], { stdio: "inherit" }),
];
let shuttingDown = false;

function shutdown(exitCode = 0) {
  if (shuttingDown) return;

  shuttingDown = true;
  for (const child of children) {
    child.kill();
  }
  process.exitCode = exitCode;
}

for (const child of children) {
  child.on("exit", (code) => {
    if (!shuttingDown && code !== 0) {
      shutdown(code ?? 1);
    }
  });
}

process.on("SIGINT", () => shutdown());
process.on("SIGTERM", () => shutdown());
