import { spawn } from "node:child_process";
const children = [];
const run = (cmd, args, env = process.env) => {
  const child = spawn(cmd, args, { stdio: "inherit", env });
  child.on("error", (error) => {
    console.error(error.message);
    shutdown(1);
  });
  children.push(child);
  return child;
};
let stopping = false;
function shutdown(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of children) child.kill();
  process.exitCode = code;
}
const db = run("powershell.exe", [
  "-NoProfile",
  "-ExecutionPolicy",
  "Bypass",
  "-File",
  "scripts/database.ps1",
  "start",
]);
db.on("exit", (code) => {
  if (code !== 0) return shutdown(code ?? 1);
  const api = run("cargo", [
    "run",
    "--manifest-path",
    "services/api/Cargo.toml",
  ]);
  const web = run(process.execPath, [
    "node_modules/next/dist/bin/next",
    "dev",
    "apps/web",
    "--hostname",
    "127.0.0.1",
  ]);
  const science = run(".local/science-venv/Scripts/python.exe", [
    "services/science/worker.py",
  ]);
  for (const child of [api, web, science])
    child.on("exit", (value) => shutdown(value ?? 0));
});
process.on("SIGINT", () => shutdown());
process.on("SIGTERM", () => shutdown());
