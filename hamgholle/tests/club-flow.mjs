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
const tab = (p, name) =>
  p.locator(".clubNav").getByRole("button", { name, exact: true }).click();
try {
  const p = await visit(1320);
  const q = await visit(360);
  await q.route("**/api/focus", async (route) => {
    if (route.request().postDataJSON().seconds === 0)
      await new Promise((resolve) => setTimeout(resolve, 200));
    await route.continue();
  });
  await click(p, "باشگاه");
  await tab(p, "فروشگاه");
  await p
    .locator(".product")
    .filter({ hasText: "تاج کوهستان" })
    .getByRole("button")
    .click();
  await click(p, "خرید و استفاده");
  await p.locator('.wallet img[src="/fox-crown.svg"]').waitFor();
  assert.ok((await p.locator(".wallet .gold").innerText()).includes("۵۰"));
  await p.reload();
  await p.locator('.campLink img[src="/fox-crown.svg"]').waitFor();
  await click(p, "مدیریت گروه");
  await p.locator("[name=label]").fill("عضو آزمایشی");
  await click(p, "ساخت کد");
  const code = await p.locator("code").innerText();
  await click(q, "ثبت‌نام با دعوت");
  for (const [name, value] of Object.entries({
    name: "مهتاب React 18",
    login: "test24",
    password: "Examplepassword123",
    code,
    goal: "۱۲۰",
  }))
    await q.locator("[name=" + name + "]").fill(value);
  await click(q, "ثبت‌نام و شروع");
  await q.locator(".hero").waitFor();
  await p.reload();
  await click(p, "باشگاه");
  await tab(p, "رقابت دونفره");
  await p.locator(".race select").selectOption({ label: "مهتاب React 18" });
  await click(p, "ارسال دعوت");
  await p.getByText("منتظر پاسخ").waitFor();
  await q.reload();
  await click(q, "باشگاه من");
  await tab(q, "رقابت دونفره");
  await click(q, "قبول دعوت");
  await q.getByText("روز ۱ از ۳").waitFor();
  await tab(q, "اتاق تمرکز");
  await q.locator(".roomToggle input").check();
  await click(q, "تنظیم و شروع تمرکز");
  await click(q, "شروع تمرکز");
  await click(q, "بستن");
  await q.locator(".attendee").waitFor();
  await tab(p, "اتاق تمرکز");
  await p.locator(".attendee").getByText("مهتاب React 18").waitFor();
  await click(q, "مدیریت تایمر");
  await click(q, "مکث");
  await click(q, "بستن");
  await q.locator(".attendee").waitFor({ state: "detached" });
  await p.reload();
  await click(p, "باشگاه");
  await tab(p, "اتاق تمرکز");
  await p.getByText("هنوز کسی وارد اتاق نشده است.").waitFor();
  for (const w of [320, 360, 390, 640, 768, 820, 1100, 1320]) {
    await p.setViewportSize({ width: w, height: 820 });
    for (const name of [
      "همراه من",
      "فروشگاه",
      "لیگ هفتگی",
      "رقابت دونفره",
      "اتاق تمرکز",
    ]) {
      await tab(p, name);
      const result = await p.evaluate(() => ({
        rtl: document.dir === "rtl",
        right:
          document
            .querySelector(".clubNav button:first-child")
            .getBoundingClientRect().left >
          document
            .querySelector(".clubNav button:last-child")
            .getBoundingClientRect().left,
        overflow: document.documentElement.scrollWidth > innerWidth,
        clipped: Array.from(document.querySelectorAll("main *")).some(
          (n) =>
            n.clientWidth > 0 &&
            n.scrollWidth > n.clientWidth + 3 &&
            !n.matches("select,input,textarea"),
        ),
      }));
      assert.deepEqual(
        result,
        { rtl: true, right: true, overflow: false, clipped: false },
        w + " " + name + " " + JSON.stringify(result),
      );
    }
  }
  assert.deepEqual(errors, []);
  console.log(
    "Shop persisted, invitation accepted, room joined and left, five RTL views checked at eight widths",
  );
} finally {
  await browser.close();
  s.close();
  db.close();
}
