import { chromium } from "playwright";
import { app } from "../server.js";
import { invite, open } from "../model.js";
import assert from "node:assert/strict";
const db = open(":memory:"),
  server = app(db, false, "B" + "a".repeat(86));
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const b = await chromium.launch({
  executablePath: process.env.BROWSER || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const p = await b.newPage({ viewport: { width: 360, height: 810 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(5000);
  await p.addInitScript(() => {
    Object.defineProperty(window, "Notification", {
      value: { requestPermission: async () => "granted" },
    });
    Object.defineProperty(window, "PushManager", { value: {} });
    Object.defineProperty(navigator.serviceWorker, "ready", {
      value: Promise.resolve({
        pushManager: {
          getSubscription: async () => null,
          subscribe: async () => ({
            toJSON() {
              return {
                endpoint: "https://fcm.googleapis.com/fcm/send/example",
                keys: { p256dh: "x".repeat(87), auth: "s".repeat(22) },
              };
            },
          }),
        },
      }),
    });
  });
  const click = (name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  await p.goto("http://127.0.0.1:" + server.address().port);
  await click("ساخت گروه");
  for (const [name, value] of Object.entries({
    code: invite(db, null, "admin"),
    name: "تست",
    login: "test_push",
    password: "Temporary15",
  }))
    await p.fill("[name=" + name + "]", value);
  await click("ساخت گروه");
  await click("یادآوری‌ها");
  await p.locator(".deviceSettings input[type=checkbox]").last().check();
  await p.fill("input[name=at]", "21:30");
  await click("فعال‌سازی اعلان");
  await p.getByText("قطع اعلان این نشست").waitFor();
  assert.equal(db.prepare("SELECT daily FROM alert_devices").get().daily, 1290);
  await click("قطع اعلان این نشست");
  await p.getByText("فعال‌سازی اعلان").waitFor();
  assert.equal(db.prepare("SELECT COUNT(*) n FROM alert_devices").get().n, 0);
  assert.deepEqual(errors, []);
  console.log("Browser opt-in and disabling verified with simulated provider");
} finally {
  await b.close();
  server.close();
  db.close();
}
