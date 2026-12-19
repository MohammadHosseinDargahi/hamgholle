import { chromium } from "playwright";
import { app } from "../server.js";
import { invite, open } from "../model.js";
import assert from "node:assert/strict";
const db = open(":memory:"),
  s = app(db);
await new Promise((r) => s.listen(0, "127.0.0.1", r));
const url = "http://127.0.0.1:" + s.address().port;
const browser = await chromium.launch({
  executablePath: process.env.BROWSER || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
const issues = [];
async function tab(w) {
  const p = await browser.newPage({ viewport: { width: w, height: 870 } });
  p.on("pageerror", (e) => issues.push(e));
  p.setDefaultTimeout(3500);
  await p.goto(url);
  return p;
}
const click = async (p, name) =>
  p.getByRole("button", { name, exact: true }).first().click();
const fill = async (p, name, v) => p.locator("[name=" + name + "]").fill(v);
async function register(p, code, login, admin) {
  await click(p, admin ? "ساخت گروه" : "ثبت‌نام با دعوت");
  for (const [k, v] of Object.entries({
    name: admin ? "مدیر گروه" : "زهرا",
    login,
    password: "Password_45",
    code,
    goal: "۶۰",
  }))
    await fill(p, k, v);
  await click(p, admin ? "ساخت گروه" : "ثبت‌نام و شروع");
  await p.locator(".hero").waitFor();
}
async function catchErrors(p) {
  assert.equal(
    await p.evaluate(() => document.body.scrollWidth <= innerWidth),
    true,
  );
  assert.equal(issues.length, 0, issues.map((e) => e.message).join());
}
try {
  const p = await tab(1320);
  await register(p, invite(db, null, "admin"), "tour20", true);
  await click(p, "از کجا شروع کنم؟");
  await click(p, "گام بعد");
  await click(p, "نوشتن گزارش");
  await p.locator("dialog input[inputmode=numeric]").fill("۴۵");
  await p.getByText("۶۲ امتیاز این روز").waitFor();
  await p.locator(".estimate button").click();
  await p.getByText("۱۰۰ امتیاز این روز").waitFor();
  await click(p, "ثبت گزارش");
  await p.locator(".burst").waitFor({ state: "attached" });
  await click(p, "ظاهر برنامه");
  await click(p, "تیره");
  await click(p, "یشمی");
  await p.locator(".options input").check();
  await p.reload();
  await p.waitForSelector(
    "html[data-night=true][data-tone=teal][data-still=true] .hero",
  );
  await p.setViewportSize({ width: 320, height: 770 });
  await click(p, "بیشتر");
  await click(p, "ظاهر برنامه");
  await catchErrors(p);
  await click(p, "خودکار");
  await p.emulateMedia({ colorScheme: "light" });
  await p.waitForSelector("html[data-night=false]");
  await p.emulateMedia({ colorScheme: "dark" });
  await p.waitForSelector("html[data-night=true]");
  await click(p, "بستن");
  await click(p, "ویرایش گزارش امروز");
  await p.locator(".estimate button").click();
  await click(p, "ذخیره تغییرات");
  await p.getByText("گزارش ذخیره شد", { exact: true }).waitFor();
  assert.equal(await p.locator(".burst").count(), 0);
  await catchErrors(p);
  console.log(
    "Onboarding, day score, no duplicate reward, 320px layout, and saved display preferences passed",
  );
} finally {
  await browser.close();
  s.close();
  db.close();
}
