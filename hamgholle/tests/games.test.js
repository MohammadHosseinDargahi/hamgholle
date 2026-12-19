import { test } from "node:test";
import assert from "node:assert/strict";
import { open, demo, state, today, atomic, report } from "../model.js";
import { occupants, presence, equip, race, optOut, wallet } from "../games.js";
import { saturday, quest, tier } from "../src/rules.js";
function group(t) {
  const db = open(":memory:");
  t.after(() => db.close());
  const first = demo(db),
    outside = demo(db);
  const [a, b, c, d] = [first, first + 1, first + 2, outside].map((id) =>
    db.prepare("SELECT * FROM members WHERE id=?").get(id),
  );
  const day = today();
  const act = (u, action, body, now = day) =>
    atomic(db, () => action(db, u, body, now));
  return { db, day, a, b, c, d, act };
}
test("closed days pay once, no double-spending or stacking in one slot", (t) => {
  const { db, a, b, day, act } = group(t);
  const money = () => wallet(db, a.id, a.goal, day);
  const before = money();
  assert.equal(before.balance, 130);
  assert.equal(before.pending, 5);
  report(db, a, { day, minutes: 120, note: "", subject: "" });
  assert.equal(money().balance, 130);
  assert.equal(money().pending, 10);
  assert.equal(wallet(db, a.id, a.goal, day + 1).balance, 140);
  act(a, equip, { item: "teal", buy: true, price: 0 });
  assert.equal(money().balance, 100);
  assert.throws(() => act(a, equip, { item: "teal", buy: true }));
  assert.throws(() => act(a, equip, { item: "crown" }));
  act(a, equip, { item: "berry", buy: true });
  assert.deepEqual(money().worn, ["berry"]);
  assert.throws(() => act(a, equip, { item: "night", buy: true }));
  assert.equal(money().balance, 60);
  assert.equal(wallet(db, b.id, b.goal, day).owned.length, 0);
});
test("league week and adaptive mission use local study dates, cap outliers", () => {
  assert.equal(saturday(2), 2);
  assert.equal(saturday(8), 2);
  assert.equal(saturday(9), 9);
  assert.deepEqual(
    [149, 150, 299, 300, 499, 500].map(tier),
    [0, 1, 1, 2, 2, 3],
  );
  const q = quest(
    [
      { day: 8, minutes: 300 },
      { day: 9, minutes: 10 },
      { day: 10, minutes: 50 },
      { day: 5, minutes: 0 },
    ],
    60,
    10,
  );
  assert.deepEqual(q, { days: 2, target: 35, avg: 35 });
  assert.equal(quest([], 10, 10).target, 10);
});
test("race invitations require membership and consent. Three study days only", (t) => {
  const { a, b, c, d, act, db, day } = group(t);
  const invite = (u, v) => act(u, race, { action: "invite", to: v.id });
  assert.throws(() => invite(a, d));
  assert.throws(() => invite(a, a));
  invite(a, b);
  assert.throws(() => invite(b, a));
  const { id } = state(db, b).play.races[0];
  const accept = { id, action: "accept" };
  assert.throws(() => act(c, race, accept));
  assert.throws(() => act(a, race, accept));
  assert.throws(() => act(b, race, accept, day + 2));
  act(b, race, accept);
  assert.throws(() => invite(a, c));
  for (const offset of [1, 2, 3])
    report(
      db,
      a,
      { minutes: 150, note: "", subject: "", day: day + offset },
      day + offset,
    );
  assert.equal(state(db, a, day + 3).play.races[0].mine, 253);
  assert.equal(state(db, b, day + 3).play.races[0].theirs, 253);
  optOut(db, b.id);
  assert.equal(state(db, a).play.races.length, 0);
});
test("optional presence is group-scoped and ends on pause, expiry, or logout", (t) => {
  const { db, a, d } = group(t);
  const now = Date.now();
  db.prepare("INSERT INTO sessions VALUES('session',?,?)").run(
    a.id,
    now + 900000,
  );
  const send = (seconds) => presence(db, a, "session", { seconds }, now);
  assert.equal(send(undefined).length, 0);
  assert.equal(send(900).length, 1);
  assert.equal(occupants(db, d.club, now).length, 0);
  assert.equal(occupants(db, a.club, now + 70001).length, 0);
  assert.equal(send(0).length, 0);
  send(30);
  assert.equal(occupants(db, a.club, now + 31000).length, 0);
  db.exec("DELETE FROM sessions");
  assert.equal(occupants(db, a.club, now).length, 0);
});
