// The member access URL points to a single loopback-only server.
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import {
  mkdirSync,
  writeFileSync,
  readFileSync,
  unlinkSync,
  renameSync,
} from "node:fs";
import { open, invite, atomic, digest } from "./model.js";
import { app } from "./server.js";

if (+process.versions.node.split(".")[0] < 24)
  throw Error("Use Node.js 24 LTS or later.");
const local = true;
const shared = process.argv[2] === "--share" && !!process.send;
const host = local ? "127.0.0.1" : process.env.IP || process.env.HOST;
const port = shared ? 0 : 3000;
if (!host || !Number.isInteger(port) || port < 0 || port > 65535)
  throw Error(
    "Set IP or HOST and PORT in the Node.js site. On your own computer, use node start.mjs --local",
  );
process.chdir(fileURLToPath(new URL(".", import.meta.url)));
process.env.SECURE_COOKIE = shared ? "1" : "0";
const dir = local ? "../local-data" : "private-data";
mkdirSync(dir, { mode: 0o700, recursive: true });
const db = open(join(dir, "study.db"));
const file = join(dir, "owner-code.txt");
function eraseUsedCode() {
  try {
    unlinkSync(file);
  } catch (e) {
    if (e.code !== "ENOENT") throw e;
  }
}
function setup() {
  if (db.prepare("SELECT 1 FROM clubs LIMIT 1").get()) {
    eraseUsedCode();
    return;
  }
  let code;
  try {
    code = readFileSync(file, "utf8").trim();
  } catch (e) {
    if (e.code !== "ENOENT") throw e;
  }
  if (
    !code ||
    !db
      .prepare(
        "SELECT 1 FROM invitations WHERE code=? AND club IS NULL AND expires>?",
      )
      .get(digest(code), Date.now())
  ) {
    db.prepare("DELETE FROM invitations WHERE club IS NULL AND label=?").run(
      "مدیر نخست",
    );
    code = invite(db, null, "مدیر نخست");
    const tmp = file + ".new";
    writeFileSync(tmp, code + "\n", { mode: 0o600 });
    renameSync(tmp, file);
  }
  return code;
}
const code = atomic(db, setup);
const server = app(db, false, null);
if (code) {
  function checkRegistration(req, res) {
    if (req.url !== "/api/register") return;
    res.once("finish", () => {
      if (
        res.statusCode === 200 &&
        db.prepare("SELECT 1 FROM clubs LIMIT 1").get()
      ) {
        try {
          eraseUsedCode();
        } catch {
          console.error("Delete the consumed owner-code.txt manually");
        }
        server.off("request", checkRegistration);
      }
    });
  }
  server.on("request", checkRegistration);
}
server.listen(port, host, () => {
  if (shared) process.send({ port: server.address().port, owner: code });
  else {
    console.log("Open http://127.0.0.1:" + port);
    if (code) console.log("One-time owner code:", code);
  }
});
if (shared) process.once("disconnect", shutdown);
function shutdown() {
  server.close(() => {
    db.close();
  });
}
process.once("SIGTERM", shutdown);
process.once("SIGINT", shutdown);
