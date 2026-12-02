import { spawn } from "node:child_process";

for (const name of ["DATABASE_URL", "ALPHA_GENOME_API_KEY"]) {
  if (!process.env[name]) throw new Error(`Missing environment variable: ${name}`);
}

const children = new Set();
let stopping = false;
let deadline;

function stop(code) {
  if (stopping) return;
  stopping = true;
  process.exitCode = code;
  for (const child of children) child.kill("SIGTERM");
  if (children.size) {
    deadline = setTimeout(() => {
      for (const child of children) child.kill("SIGKILL");
    }, 18_000);
  }
}

function run(name, executable, args, env = process.env) {
  const child = spawn(executable, args, { stdio: "inherit", env });
  children.add(child);
  child.once("error", (error) => {
    console.error(`${name}: ${error.message}`);
    stop(1);
  });
  child.once("close", (code, signal) => {
    children.delete(child);
    if (!stopping) {
      console.error(`${name} exited (${signal ?? code})`);
      stop(1);
    }
    if (!children.size) clearTimeout(deadline);
  });
}

process.once("SIGTERM", () => stop(0));
process.once("SIGINT", () => stop(0));
run("Rust API", "genome-api", [], { ...process.env, API_BIND: "127.0.0.1:8080" });

try {
  let ready = false;
  for (let attempt = 0; attempt < 60 && !stopping; attempt++) {
    try {
      const response = await fetch("http://127.0.0.1:8080/api/v1/health", {
        signal: AbortSignal.timeout(1000),
      });
      await response.arrayBuffer();
      if (response.ok) { ready = true; break; }
    } catch {
      // The API may still be applying database migrations.
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  if (!stopping) {
    if (!ready) throw new Error("Rust API startup timed out");
    run("Python worker", "/opt/venv/bin/python", ["services/science/worker.py"]);
    run("Next.js", process.execPath, [
      "node_modules/next/dist/bin/next", "start", "apps/web",
      "--hostname", "0.0.0.0", "--port", process.env.PORT ?? "3000",
    ]);
  }
} catch (error) {
  console.error(error.message);
  stop(1);
}
