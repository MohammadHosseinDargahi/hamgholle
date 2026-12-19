import { test } from "node:test";
import assert from "node:assert/strict";
import { open, invite, today } from "../model.js";
import { app } from "../server.js";
import { dispatch } from "../alerts.js";
import { stamp } from "../src/plan-rules.js";
async function setup(t) {
  const db = open(":memory:"),
    s = app(db, false, "test-key");
  await new Promise((r) => s.listen(0, "127.0.0.1", r));
  t.after(() => {
    s.close();
    db.close();
  });
  function client() {
    let cookie = "";
    return async (path, b = {}, status = 200) => {
      const res = await fetch(
        "http://127.0.0.1:" + s.address().port + "/api/" + path,
        {
          method: path === "state" ? "GET" : "POST",
          headers: { cookie, "x-hq": "1", "content-type": "application/json" },
          body: path === "state" ? undefined : JSON.stringify(b),
        },
      );
      const out = await res.json();
      assert.equal(res.status, status, path + " " + out.error);
      cookie = res.headers.get("set-cookie")?.split(";")[0] ?? cookie;
      return out;
    };
  }
  const owner = client(),
    user = {
      login: "test_owner",
      name: "مدیر",
      password: "Temporary!15",
      goal: 45,
      title: "چالش تمرین",
      days: 30,
      visible: true,
    };
  await owner("register", { ...user, code: invite(db, null, "مدیر") });
  return { db, client, user, owner };
}
test("One-time recovery, replacement, password change and revocation across sessions", async (t) => {
  const { owner, user, client, db } = await setup(t),
    other = client(),
    restore = client();
  await other("login", user);
  assert.equal((await owner("state")).access.sessions, 2);
  const opts = { action: "key", current: user.password };
  await owner("security", { ...opts, current: "wrongpass" }, 400);
  const first = await owner("security", opts);
  const second = await owner("security", opts);
  assert.ok(!JSON.stringify(await owner("state")).includes(second.recoveryKey));
  assert.notEqual(
    db.prepare("SELECT fingerprint FROM recovery").get().fingerprint,
    second.recoveryKey.replaceAll("-", ""),
  );
  const replacement = {
    login: user.login,
    password: "ReplacementPass15",
    recovery: second.recoveryKey,
  };
  await restore(
    "recover",
    { ...replacement, recovery: first.recoveryKey },
    400,
  );
  const responses = await Promise.allSettled([
    restore("recover", replacement),
    client()("recover", replacement),
  ]);
  assert.equal(responses.filter((r) => r.status === "fulfilled").length, 1);
  await other("recover", replacement, 400);
  assert.equal((await owner("state")).me, undefined);
  assert.equal((await other("state")).me, undefined);
  await owner("login", user, 400);
  await owner("login", replacement);
  await other("login", replacement);
  await owner("security", { action: "others", current: replacement.password });
  assert.equal((await other("state")).me, undefined);
  assert.equal((await owner("state")).access.sessions, 1);
  await owner("security", {
    action: "password",
    current: replacement.password,
    password: "NewSecureExample15",
  });
  await other("login", replacement, 400);
  await other("login", { ...replacement, password: "NewSecureExample15" });
});
test("Pilot with 20 synthetic accounts, invitation pause, seats and private notes", async (t) => {
  const { owner, user, client } = await setup(t);
  const policy = {
    capacity: 20,
    locked: false,
    notice: "جمعه مرور گروهی داریم",
  };
  const join = async (i) => ({
    ...user,
    login: "pilot_" + i,
    code: (await owner("invite", { label: "guest " + i })).code,
  });
  const first = await join(1);
  await owner("policy", { ...policy, locked: true });
  const one = client();
  await one("register", first, 400);
  await owner("invite", { label: "تست" }, 400);
  await owner("policy", policy);
  assert.equal((await one("register", first)).policy.notice, policy.notice);
  await one("policy", { ...policy, capacity: 500 }, 403);
  await one("report", {
    day: today(),
    minutes: 42,
    subject: "Private subject",
    note: "Private note",
  });
  for (let i = 2; i <= 18; i++) await client()("register", await join(i));
  const [a, b] = await Promise.all([join(19), join(20)]);
  const outcomes = await Promise.allSettled([
    client()("register", a),
    client()("register", b),
  ]);
  assert.equal(outcomes.filter((r) => r.status === "fulfilled").length, 1);
  const final = await owner("state");
  assert.equal(final.total, 20);
  assert.equal(final.activeToday, 1);
  assert.doesNotMatch(JSON.stringify(final), /Private note|Private subject/);
  await owner("policy", { ...policy, capacity: 19 }, 400);
});
test("Opt-in dispatch is generic, once per event, skipped after reports and revoked on logout", async (t) => {
  const { owner, user, db } = await setup(t);
  const sub = {
    endpoint: "https://fcm.googleapis.com/fcm/send/example",
    keys: { p256dh: "x".repeat(87), auth: "a".repeat(22) },
  };
  const prefs = { subscription: sub, daily: 1210, lessons: true };
  await owner(
    "alerts",
    {
      ...prefs,
      subscription: { ...sub, endpoint: "https://example.org/push" },
    },
    400,
  );
  const day = today();
  await owner("plan", {
    action: "add",
    day,
    start: 1225,
    lead: 15,
    title: "secret session",
    length: 25,
  });
  const registered = await owner("alerts", prefs);
  assert.equal(registered.alerts.daily, 1210);
  assert.doesNotMatch(JSON.stringify(registered), /fcm.googleapis.com/);
  const sent = [];
  const tick = () =>
    dispatch(db, async (s, payload) => sent.push(payload), stamp(day, 1210));
  await tick();
  await tick();
  assert.deepEqual(sent, ['{"kind":"daily"}', '{"kind":"plan"}']);
  await owner("report", { day, minutes: 30, subject: "study", note: "" });
  await owner("alerts", { action: "disable" });
  await owner("alerts", prefs);
  await tick();
  assert.equal(sent.length, 3);
  await owner("logout");
  assert.equal(db.prepare("SELECT count(*) n FROM alert_devices").get().n, 0);
});
test("Production push module creates a valid outgoing request without contacting a provider", async (t) => {
  const web = (await import("web-push")).default;
  const { randomBytes } = await import("node:crypto");
  const keys = web.generateVAPIDKeys();
  const client = web.generateVAPIDKeys();
  web.setVapidDetails(
    "mailto:pilot@example.org",
    keys.publicKey,
    keys.privateKey,
  );
  const request = web.generateRequestDetails(
    {
      endpoint: "https://fcm.googleapis.com/fcm/send/sample",
      keys: {
        auth: randomBytes(16).toString("base64url"),
        p256dh: client.publicKey,
      },
    },
    JSON.stringify({ kind: "plan" }),
    { TTL: 300 },
  );
  assert.equal(request.method, "POST");
  assert.equal(request.headers.TTL, 300);
  assert.ok(request.body.length > 0);
});
