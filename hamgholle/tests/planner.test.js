import { test } from "node:test";
import assert from "node:assert/strict";
import { open, demo, state, atomic, today } from "../model.js";
import { plan, claim } from "../planner.js";
import { wallet } from "../games.js";
import {
  analyze,
  stamp,
  clockAt,
  upcoming,
  calendarFile,
} from "../src/plan-rules.js";
function group(t) {
  const db = open(":memory:");
  t.after(() => db.close());
  const id = demo(db),
    day = today();
  const [u, v] = [id, id + 1].map((n) =>
    db.prepare("select * from members where id=?").get(n),
  );
  const save = (body, who = v) =>
    atomic(db, () => plan(db, who, body, day, 700));
  const view = (who = v) => state(db, who, day);
  const input = {
    action: "add",
    day,
    start: 360,
    title: "Secret",
    length: 30,
    lead: 5,
  };
  return { db, u, v, day, view, input, save };
}
test("Multi-day plans are atomic, private and editable only by their owner", (t) => {
  const { input, view, save, day, u } = group(t);
  save({ ...input, day: day + 2 });
  assert.throws(() => save({ ...input, repeat: true }));
  assert.equal(view().plans.length, 1);
  const id = view().plans[0].id;
  assert.throws(() => save({ action: "delete", id }, u));
  assert.ok(!JSON.stringify(view(u)).includes("Secret"));
  save({ ...input, action: "edit", start: 500, id });
  save({ ...input, repeat: true });
  assert.equal(view().plans.length, 8);
  assert.throws(() => save({ ...input, start: 1610 }));
  assert.throws(() => save({ ...input, day: day + 30 }));
  assert.throws(() => save({ action: "finish", actual: 710, rating: 5, id }));
  save({ action: "finish", actual: 420, rating: 4, id });
  assert.equal(view().plans.find((p) => p.id === id).rating, 4);
  assert.ok(!view().trends);
  assert.ok(
    view(u).trends.every((r) => r.goals <= r.studied && r.studied <= r.total),
  );
});
test("Chest pays only once for each five settled days without changing XP", (t) => {
  const { db, u, view, day } = group(t);
  const before = view(u);
  assert.equal(before.play.available, 3);
  claim(db, u, { milestone: 1 }, day);
  assert.throws(() => claim(db, u, { milestone: 1 }, day));
  assert.throws(() => claim(db, u, { milestone: 4 }, day));
  assert.equal(wallet(db, u.id, u.goal, day).balance, before.play.balance + 15);
  assert.equal(view(u).stats.xp, before.stats.xp);
});
test("Tehran clock, reminder window and minimal calendar event", () => {
  const p = {
    day: 20470,
    start: 1500,
    lead: 15,
    length: 25,
    id: 30,
    title: "secret",
  };
  const now = stamp(p.day, p.start);
  assert.equal(clockAt(now), 1500);
  assert.equal(today(now), p.day);
  assert.equal(upcoming([p], now - 16 * 60000).length, 0);
  assert.equal(upcoming([p], now - 15 * 60000).length, 1);
  assert.equal(upcoming([p], now + 25 * 60000).length, 0);
  assert.equal(upcoming([{ ...p, rating: 2 }], now).length, 0);
  assert.match(calendarFile(p), /TRIGGER:-PT15M/);
  assert.doesNotMatch(calendarFile(p), /secret/);
});
test("Time insights require enough actual self-ratings in two slots", (t) => {
  const { view, u } = group(t);
  const data = view(u);
  assert.equal(analyze(data).best.label, "صبح");
  assert.equal(analyze({ ...data, plans: data.plans.slice(0, 5) }).best, null);
  assert.equal(
    analyze({ ...data, plans: data.plans.map((p) => ({ ...p, rating: 3 })) })
      .best,
    null,
  );
});
