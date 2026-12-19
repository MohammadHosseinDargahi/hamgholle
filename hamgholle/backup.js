import { backup } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { open } from "./model.js";
mkdirSync("backups", { recursive: true, mode: 0o700 });
const db = open();
const file = "backups/club-" + Date.now() + ".db";
await backup(db, file);
db.close();
console.log(file);
