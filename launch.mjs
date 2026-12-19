import { fork, spawn, spawnSync } from "node:child_process";
import { randomBytes, createHash } from "node:crypto";
import {
  existsSync,
  readFileSync,
  writeFileSync,
  mkdirSync,
  chmodSync,
} from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createInterface } from "node:readline/promises";
import { once } from "node:events";
const root = dirname(fileURLToPath(import.meta.url));
process.chdir(root);
const win = process.platform === "win32";
const arch = process.arch === "arm64" && !win ? "arm64" : "amd64";
const hash = (b) => createHash("sha256").update(b).digest("hex");
function run(cmd, args, cwd = root) {
  const r = spawnSync(cmd, args, {
    cwd,
    stdio: "inherit",
    env: { ...process.env, WRANGLER_HIDE_BANNER:"true",WRANGLER_SEND_METRICS: "false" },
  });
  if (r.error) throw r.error;
  if (r.status !== 0) throw Error("Setup stopped. Check the message above.");
}
function read(name) {
  return JSON.parse(readFileSync(name, "utf8"));
}
function write(name, value) {
  writeFileSync(name, JSON.stringify(value, null, 2), { mode: 0o600 });
}
function tunnelBinary() {
  const name = win
    ? "cloudflared-windows-amd64.exe"
    : "cloudflared-" +
      process.platform +
      "-" +
      arch +
      (process.platform === "darwin" ? ".tgz" : "");
  const [url, sum] = read("downloads.json")[name] || [];
  if (!url) throw Error("Unsupported platform");
  mkdirSync("tools", { recursive: true });
  const file = resolve("tools", name);
  if (!existsSync(file) || hash(readFileSync(file)) !== sum) {
    console.log("Downloading the official Cloudflare tunnel client...");
    run(win ? "curl.exe" : "curl", [
      "--fail",
      "--location",
      "--retry",
      "2",
      "--proto",
      "=https",
      "-o",
      file,
      url,
    ]);
    if (hash(readFileSync(file)) !== sum)
      throw Error("Download verification failed, stopping.");
  }
  if (name.endsWith(".tgz")) {
    run("tar", ["-xzf", file, "-C", "tools"]);
    return resolve("tools", "cloudflared");
  }
  if (!win) chmodSync(file, 0o700);
  return file;
}
function printCode(code) {
  if (code)
    console.log(
      "\nPRIVATE OWNER CODE (do not share): " +
        code +
        "\nUse this only once to create your group.\n",
    );
}
async function quick() {
  const program = tunnelBinary();
  const server = fork("hamgholle/start.mjs", ["--share"], {
    stdio: ["inherit", "inherit", "inherit", "ipc"],
  });
  let tunnel;
  function stop() {
    if (tunnel && !tunnel.killed) tunnel.kill();
    if (server.connected) server.disconnect();
  }
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
  server.once("exit", () => {
    if (tunnel && !tunnel.killed) tunnel.kill();
  });
  try {
    const ready = await Promise.race([
      once(server, "message").then(([v]) => v),
      once(server, "exit").then(() => {
        throw Error("Local server stopped");
      }),
    ]);
    const address = "http://127.0.0.1:" + ready.port;
    const status = await fetch(address + "/api/state");
    if ((await status.json()).preview !== false)
      throw Error("Private registration required");
    printCode(ready.owner);
    console.log(
      "Starting a temporary public login page. Leave this window open. Press Ctrl+C to stop.",
    );
    tunnel = spawn(program, ["tunnel", "--no-autoupdate", "--url", address], {
      stdio: ["ignore", "pipe", "pipe"],
    });
    let found = false;
    const line = (b) => {
      const text = b.toString();
      const link = text.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com\b/i);
      if (link && !found) {
        found = true;
        console.log(
          "\nGROUP URL (share just this link):\n" +
            link[0] +
            "\n\nGive each member their own invitation code. Do not share this window.",
        );
      }
      if (/\bERR\b|\bFATAL\b/.test(text)) console.error(text.trim());
    };
    tunnel.stdout.on("data", line);
    tunnel.stderr.on("data", line);
    const [code] = await once(tunnel, "exit");
    if (code || !found)
      throw Error(
        "Tunnel unavailable. Check the internet connection or use option 2.",
      );
  } finally {
    stop();
  }
}
function deploy() {
  const dir = resolve("cloud");
  const privateDir = resolve("private");
  mkdirSync(privateDir, { recursive: true, mode: 0o700 });
  const record = join(privateDir, "deployment.json");
  let id = existsSync(record)
    ? read(record)
    : { name: "hamgholle-" + randomBytes(6).toString("hex") };
  if (!id.owner || id.until < Date.now()) {
    id.owner = randomBytes(10).toString("hex");
    id.until = Date.now() + 7 * 86400000;
    write(record, id);
  }
  const conf = read("cloud/worker-template.json");
  conf.name = id.name;
  conf.vars = { OWNER_HASH: hash(id.owner), OWNER_EXPIRY: String(id.until) };
  write("cloud/wrangler.json", conf);
  const npm = win
    ? join(dirname(process.execPath), "node_modules/npm/bin/npm-cli.js")
    : "npm";
  const args = [
    "ci",
    "--ignore-scripts",
    "--no-audit",
    "--no-fund",
    "--include=optional",
  ];
  console.log(
    "Preparing the Cloudflare deployment tools. In the browser, sign in to your free Cloudflare account and allow Wrangler.",
  );
  if (win) run(process.execPath, [npm, ...args], dir);
  else run(npm, args, dir);
  const wrangler = join(dir, "node_modules/wrangler/bin/wrangler.js");
  run(process.execPath, [wrangler, "deploy"], dir);
  console.log(
    "\nUse the workers.dev URL shown above. Keep this folder for future updates.",
  );
  console.log("For a new group only:");
  printCode(id.owner);
}
const terminal = createInterface({
  input: process.stdin,
  output: process.stdout,
});
console.log(
  "HAMGHOLLE 2\n1  Temporary online test - no account, public sign-in page while this PC stays on.\n2  Publish to your Cloudflare Workers account - stable URL, public sign-in page.\n3  Local only - no sharing.\n0  Quit.",
);
const opt = await terminal.question("Choose 1, 2, 3 or 0: ");
terminal.close();
try {
  if (opt === "1") await quick();
  else if (opt === "2") deploy();
  else if (opt === "3")
    run(process.execPath, ["hamgholle/start.mjs", "--local"]);
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
}
