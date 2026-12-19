import { chromium } from "playwright";
import { app } from "../server.js";
import { open } from "../model.js";
import assert from "node:assert/strict";
const db = open(":memory:"),
  s = app(db, true);
await new Promise((r) => s.listen(0, "127.0.0.1", r));
const browser = await chromium.launch({
  executablePath: process.env.BROWSER || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
const errors = [];
async function visit(width) {
  const p = await browser.newPage({ viewport: { width, height: 820 } });
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(5000);
  await p.goto("http://127.0.0.1:" + s.address().port);
  await p.locator(".hero").waitFor();
  return p;
}
const click = (p, name) =>
  p.getByRole("button", { name, exact: true }).first().click();
try {
  const p = await visit(1320);
  await click(p, "برنامهٔ من");
  await p.locator(".coachBox").waitFor();
  await click(p, "جلسهٔ جدید");
  await p.fill("[name=title]", "مطالعهٔ Python 3");
  await p.fill("[name=start]", "11:35");
  await p.fill("[name=length]", "۳۵");
  await p.selectOption("[name=lead]", "15");
  await p.check("[name=repeat]");
  await click(p, "ذخیرهٔ جلسه");
  const row = p.locator(".sessionLine").filter({ hasText: "Python 3" });
  await row.waitFor();
  await row.getByRole("button", { name: "ویرایش جلسه" }).click();
  await p.fill("[name=start]", "08:30");
  await click(p, "ذخیرهٔ جلسه");
  await p.locator("dialog [role=alert]").waitFor();
  await p.fill("[name=start]", "10:15");
  await click(p, "ذخیرهٔ جلسه");
  await p.locator("dialog").waitFor({ state: "detached" });
  const event = p.waitForEvent("download");
  await row.getByRole("button", { name: "ذخیره در تقویم" }).click();
  const file = await event;
  assert.match(file.suggestedFilename(), /\.ics$/);
  const body = await (
    await import("node:fs/promises")
  ).readFile(await file.path(), "utf8");
  assert.match(body, /TRIGGER:-PT15M/);
  assert.doesNotMatch(body, /Python/);
  await row.getByRole("button", { name: "انجام شد" }).click();
  await p.fill("[name=actual]", "03:00");
  await p.check('[name=rating][value="4"]');
  await click(p, "ثبت ارزیابی");
  await row.getByText(/تمرکز ۴ از ۵/).waitFor();
  await click(p, "باز کردن صندوق");
  await p.getByText("۱۴۵ سکه در کیف").waitFor();
  await p.reload();
  await click(p, "برنامهٔ من");
  await p.getByText("۱۴۵ سکه در کیف").waitFor();
  await row.getByText(/تمرکز ۴ از ۵/).waitFor();
  await row.getByRole("button", { name: "حذف جلسه" }).click();
  await click(p, "تأیید حذف");
  await row.waitFor({ state: "detached" });
  for (const name of ["برنامهٔ من", "مدیریت گروه"]) {
    await p.setViewportSize({ width: 1320, height: 830 });
    await click(p, name);
    if (name === "مدیریت گروه")
      await p.selectOption(".adminSummary select", "goals");
    for (const width of [1320, 1100, 820, 768, 640, 390, 360, 320]) {
      await p.setViewportSize({ width, height: 820 });
      assert.ok(
        await p.evaluate(
          () =>
            document.dir === "rtl" &&
            document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      const over = await p.evaluate(() =>
        [...document.querySelectorAll("main *")]
          .filter(
            (n) =>
              n.clientWidth > 1 &&
              n.scrollWidth > n.clientWidth + 3 &&
              !n.matches("select,input,textarea"),
          )
          .map((n) => n.className),
      );
      assert.deepEqual(over, [], width + " " + name);
    }
  }
  await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await p.waitForFunction(() => !!navigator.serviceWorker.controller);
  const manifest = await p.evaluate(() =>
    fetch("/app.webmanifest").then((r) => r.json()),
  );
  assert.equal(manifest.display, "standalone");
  for (const icon of manifest.icons)
    assert.ok(
      (await p.request.get(new URL(icon.src, p.url()).toString())).ok(),
    );
  await p.context().setOffline(true);
  await p.reload();
  await p.getByText("تلاش دوباره").waitFor();
  assert.ok(await p.evaluate(async () => !(await caches.match("/api/state"))));
  await p.context().setOffline(false);
  await p.getByText("تلاش دوباره").click();
  await p.locator(".hero").waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "Planner changes, collision handling, calendar export, rating, reward, RTL, install assets, offline fallback and recovery passed",
  );
} finally {
  await browser.close();
  s.close();
  db.close();
}
