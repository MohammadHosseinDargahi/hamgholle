import test from "node:test";
import assert from "node:assert/strict";
import { today, stats, report, open, atomic, invite, DAY } from "../model.js";
import { app } from "../server.js";
test("Tehran rollover at 03:00", () => {
  const date = Date.parse("2026-01-13");
  assert.equal(today(date - 30 * 60000 - 1), date / DAY - 1);
  assert.equal(today(date - 30 * 60000), date / DAY);
});
test("equal credit at goal, no overtime inflation, leave preserves streak", () => {
  const s = stats(
    [60, 0, 100, 10].map((minutes, i) => ({ minutes, late: 0, day: i })),
    60,
    4,
  );
  assert.equal(s.streak, 3);
  assert.equal(s.xp, 221);
  assert.equal(s.success, 2);
  assert.equal(s.leaves, 1);
  assert.equal(stats([{ minutes: 600, late: 0, day: 1 }], 20, 4).streak, 0);
  assert.equal(stats([{ minutes: 30, late: 0, day: 1 }], 30, 1).xp, 100);
});
function setup() {
  const db = open(":memory:");
  db.exec(
    "INSERT INTO clubs VALUES(1,'t',10,10,0);INSERT INTO members(id,club,goal,joined,name) VALUES(1,1,60,11,'tester')",
  );
  const member = db.prepare("SELECT * FROM members").get();
  const save = (day, now, minutes = 60, recover = false) =>
    atomic(db, () =>
      report(
        db,
        member,
        { day, minutes, note: "", subject: "", recover, leave: minutes === 0 },
        now,
      ),
    );
  return {
    db,
    save,
    read: () => db.prepare("SELECT * FROM reports ORDER BY day").all(),
  };
}
test("only own eligible dates, future and late bounds, no repeat recovery", () => {
  const { save, read } = setup();
  for (const d of [10, 11, 15.5, 17, 21])
    assert.throws(() => save(d, 16, 60, true));
  assert.throws(() => save(13, 16));
  assert.throws(() => save(13, 16, 0, true));
  save(13, 16, 60, true);
  assert.throws(() => save(13, 16, 60, true));
  save(14, 16, 55, true);
  assert.throws(() => save(15, 16, 30, true));
  assert.equal(stats(read(), 60, 16).tokens, 0);
});
test("same-day edits, invalid durations, two leaves, challenge end", () => {
  const { read, save } = setup();
  for (const n of [-1, 12.5, 961]) assert.throws(() => save(11, 11, n));
  save(11, 11, 9);
  save(11, 11, 40);
  assert.equal(read().length, 1);
  assert.equal(read()[0].minutes, 40);
  save(12, 12, 0);
  save(13, 13, 0);
  assert.throws(() => save(14, 14, 0));
  assert.throws(() => save(20, 20));
  save(19, 20, 60, true);
});
test("registration, atomic invitation use, role and club isolation, privacy, sessions", async (t) => {
  const db = open(":memory:"),
    server = app(db);
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  t.after(() => {
    server.close();
    db.close();
  });
  function client() {
    let cookie = "";
    return async (action, b = {}, status = 200) => {
      const res = await fetch(
        "http://127.0.0.1:" + server.address().port + "/api/" + action,
        {
          method: action === "state" ? "GET" : "POST",
          headers: { "Content-Type": "application/json", "X-HQ": "1", cookie },
          body: action === "state" ? undefined : JSON.stringify(b),
        },
      );
      const data = await res.json();
      assert.equal(res.status, status, action + " " + data.error);
      cookie = res.headers.get("set-cookie")?.split(";")[0] ?? cookie;
      return data;
    };
  }
  const admin = client(),
    member = client(),
    other = client(),
    guest = client();
  await guest("demo", {}, 401);
  await guest("report", {}, 401);
  const user = {
    login: "admin",
    password: "testcase123",
    name: "مدیر",
    days: 40,
    title: "مطالعه",
    visible: true,
    goal: 45,
  };
  await admin("register", { ...user, code: invite(db, null, "owner") });
  const { code } = await admin("invite", { label: "شخص" });
  const b = { ...user, name: "عضو", login: "test", code, visible: false };
  const state = await member("register", b);
  assert.equal(state.me.admin, 0);
  assert.equal(state.members, undefined);
  await guest("register", { ...b, login: "another" }, 400);
  await member("invite", { label: "bad" }, 403);
  await member("report", {
    day: today(),
    minutes: 45,
    subject: "subject",
    note: "private",
    member: 1,
  });
  const a = await admin("state");
  assert.equal(a.board.length, 1);
  assert.equal(a.reports.length, 0);
  assert.equal(JSON.stringify(a).includes("private"), false);
  assert.equal(a.activeToday, 1);
  await other("register", {
    ...user,
    login: "other",
    code: invite(db, null, "owner"),
  });
  await other("member", { id: state.me.id, active: false }, 400);
  const { code: toCancel, invites } = await admin("invite", { label: "لغو" });
  await admin("revoke", { id: invites[0].id });
  await guest("register", { ...b, login: "another", code: toCancel }, 400);
  await member("logout");
  assert.equal((await member("login", b)).stats.xp, 100);
  await admin("member", { id: state.me.id, active: false });
  assert.equal((await member("state")).me, undefined);
  await member("login", b, 400);
});
test("one winner for a concurrent invitation, real groups require owner code", async (t) => {
  const db = open(":memory:"),
    server = app(db);
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  t.after(() => {
    server.close();
    db.close();
  });
  const register = async (login, code) =>
    fetch("http://127.0.0.1:" + server.address().port + "/api/register", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-HQ": "1" },
      body: JSON.stringify({
        create: true,
        login,
        password: "testcase123",
        name: "مدیر",
        days: 40,
        title: "مطالعه",
        visible: true,
        goal: 45,
        code,
      }),
    });
  assert.equal((await register("empty")).status, 400);
  const code = invite(db, null, "admin");
  const result = await Promise.all([
    register("first", code),
    register("second", code),
  ]);
  assert.deepEqual(result.map((r) => r.status).sort(), [200, 400]);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM clubs").get().n, 1);
});
