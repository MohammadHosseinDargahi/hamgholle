import { test } from "node:test";
import assert from "node:assert/strict";
import { demo, open, atomic, today, state, report } from "../model.js";
import { circle, leaveCircle } from "../circles.js";
import { weekly, gems, trailDays } from "../src/journey.js";
function setup(t) {
  const db = open(":memory:");
  t.after(() => db.close());
  const ids = [demo(db), demo(db)];
  const [a, b] = ids.map((id) =>
    db.prepare("SELECT * FROM members WHERE id=?").get(id),
  );
  const act = (u, action, id) =>
    atomic(db, () =>
      circle(db, u, { action, id, title: "گروه Test 42", target: 6 }),
    );
  const get = (u) => state(db, u).circles;
  return { db, a, b, act, get };
}
test("Circles protect rosters across clubs, enforce one membership and remove empty teams", (t) => {
  const { db, a, b, act, get } = setup(t);
  act(a, "create");
  const team = get(a)[0];
  assert.equal(team.steps, 1);
  assert.throws(() => act(a, "join", get(a)[1].id));
  assert.throws(() => act(b, "join", team.id));
  assert.throws(() => act(b, "remove", team.id));
  assert.ok(
    get(b).every(
      (x) => !x.roster && x.steps === undefined && !x.title.includes("Test"),
    ),
  );
  const peer = db.prepare("SELECT * FROM members WHERE id=?").get(a.id + 10);
  assert.equal(get(peer)[0].roster, undefined);
  assert.throws(() => act(peer, "create"));
  act(peer, "join", team.id);
  assert.equal(get(peer)[0].roster.length, 2);
  assert.throws(() => act(peer, "remove", team.id));
  leaveCircle(db, peer.id);
  assert.equal(get(a)[0].count, 1);
  act(a, "leave", team.id);
  assert.ok(!get(a).some((x) => x.id === team.id));
});
test("Membership starts today, edits replace contributions, capacity is six", (t) => {
  const { db, a, act, get } = setup(t);
  act(a, "create");
  const id = get(a)[0].id;
  const record = (minutes) =>
    report(db, a, { minutes, note: "secret", subject: "secret", day: today() });
  record(9);
  assert.equal(get(a)[0].steps, 0);
  record(10);
  record(75);
  assert.equal(get(a)[0].steps, 1);
  for (let i = 1; i <= 6; i++) {
    const u = db.prepare("SELECT * FROM members WHERE id=?").get(a.id + i);
    leaveCircle(db, u.id);
    if (i === 6) assert.throws(() => act(u, "join", id));
    else act(u, "join", id);
  }
  assert.equal(get(a)[0].count, 6);
  assert.ok(!JSON.stringify(get(a)).includes("secret"));
  act(a, "remove", id);
  assert.equal(
    db.prepare("SELECT COUNT(*) n FROM hikers WHERE circle=?").get(id).n,
    0,
  );
});
test("Weekly summaries handle Saturday, late join, missed day and end of challenge", () => {
  const data = {
    day: 9,
    club: { start: 2, days: 10 },
    me: { joined: 5, goal: 60 },
    reports: [
      { day: 5, minutes: 60 },
      { day: 8, minutes: 90 },
      { day: 9, minutes: 20 },
    ],
  };
  assert.deepEqual(weekly(data).values, [
    20,
    null,
    null,
    null,
    null,
    null,
    null,
  ]);
  const prev = weekly(data, 1);
  assert.deepEqual(prev.values, [null, null, null, 60, 0, 0, 90]);
  assert.equal(prev.hits, 2);
  assert.equal(prev.best, 6);
  assert.equal(prev.minutes, 150);
  assert.deepEqual(weekly({ ...data, day: 100 }).values, [
    20,
    0,
    0,
    null,
    null,
    null,
    null,
  ]);
});
test("Milestones scale for late arrivals, badges respect calendar and real breaks", () => {
  assert.deepEqual(trailDays(40), [0, 7, 13, 20, 26, 32]);
  assert.equal(trailDays(1).at(-1), 1);
  const reports = [2, 3, 4, 5, 6, 8, 9].map((day) => ({ day, minutes: 60 }));
  assert.deepEqual(
    gems({
      reports,
      me: { goal: 60 },
      cards: [{ reviewed: 8 }, { reviewed: null }],
    }),
    [6, 5, 1],
  );
});
