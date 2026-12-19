import { open, state, atomic, today } from "../model.js";
const db = open(":memory:");
const start = today() - 39;
db.prepare("INSERT INTO clubs VALUES(1,?,?,40,0)").run("challenge", start);
const member = db.prepare(
  "INSERT INTO members (id,club,name,avatar,goal,joined) VALUES(?,1,'member',1,60,?)",
);
const add = db.prepare("INSERT INTO reports VALUES (?,?,60,'','',0)");
atomic(db, () => {
  for (let i = 1; i <= 141; i++) {
    member.run(i, start);
    for (let j = 0; j < 40; j++) add.run(i, start + j);
  }
});
const admin = db.prepare("SELECT * FROM members WHERE id=1").get();
const times = [];
for (let i = 0; i < 50; i++) {
  const begin = performance.now();
  const s = state(db, { ...admin, admin: 1 });
  if (s.board.length !== 141 || s.stats.xp !== 4000) throw Error("state");
  times.push(performance.now() - begin);
}
console.log(
  "141 members, 5640 entries, median and p95 (ms)",
  times.sort((a, b) => a - b)[25],
  times[47],
);
db.close();
