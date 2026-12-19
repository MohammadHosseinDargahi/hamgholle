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
  await register(p, invite(db, null, "Admin"), "owner", true);
  await click(p, "مدیریت گروه");
  await fill(p, "label", "زهرا");
  await click(p, "ساخت کد");
  const code = await p.locator("code").innerText();
  const q = await tab(385);
  await register(q, code, "zahra", false);
  await click(q, "ثبت گزارش امروز");
  await q.locator('input[inputmode="numeric"]').fill("۴۵");
  await fill(q, "note", "یادداشت شخصی");
  await click(q, "ثبت گزارش");
  await q.locator("dialog").waitFor({ state: "detached" });
  assert.ok((await q.locator(".k0").innerText()).includes("۴۵"));
  await click(q, "ویرایش گزارش امروز");
  await click(q, "+ ۱۵");
  await click(q, "ذخیره تغییرات");
  await q.locator("dialog").waitFor({ state: "detached" });
  assert.ok((await q.locator(".k2").innerText()).includes("۱۰۰"));
  await click(q, "حساب کاربری");
  await fill(q, "name", "زهرا محمدی");
  await q.locator("dialog input[type=checkbox]").uncheck();
  await click(q, "ذخیره تغییرات");
  await q.locator("dialog").waitFor({ state: "detached" });
  await click(q, "منو");
  await click(q, "گزارش‌های من");
  await q.getByText("یادداشت شخصی").waitFor();
  await catchErrors(q);
  await p.reload();
  await click(p, "مدیریت گروه");
  await p.getByText("گزارش داده", { exact: true }).waitFor();
  assert.ok(!(await p.locator("body").innerText()).includes("یادداشت شخصی"));
  for (const page of [
    "گزارش‌های من",
    "مسیر چالش",
    "رتبه‌بندی",
    "دستاوردها",
    "داشبورد",
  ]) {
    await click(p, page);
    await catchErrors(p);
  }
  await click(q, "حساب کاربری");
  await q
    .locator("input[type=file]")
    .setInputFiles({
      name: "sample.png",
      mimeType: "image/png",
      buffer: await p.locator(".hero").screenshot(),
    });
  await q.getByText("حذف عکس", { exact: true }).waitFor();
  await fill(q, "bio", "علاقه‌مند به یادگیری");
  await click(q, "ذخیره تغییرات");
  await q.locator("dialog").waitFor({ state: "detached" });
  await click(q, "منو");
  await click(q, "پاتوق گروه");
  await click(q, "نوشتن تجربه");
  await fill(q, "body", "تمرین‌های امروز خیلی خوب بود");
  await click(q, "معرفی کتاب، ویدیو یا منبع دیگر");
  await fill(q, "title", "کتاب اول");
  await click(q, "انتشار در گروه");
  await q.locator("dialog").waitFor({ state: "detached" });
  await catchErrors(q);
  await p.reload();
  await click(p, "پاتوق گروه");
  await p.getByText("کتاب اول", { exact: true }).waitFor();
  const pic = p.locator(".story img").first();
  await pic.evaluate((node) => node.decode());
  assert.equal(await pic.evaluate((node) => node.naturalWidth), 160);
  await pic.click();
  await p.getByText("علاقه‌مند به یادگیری", { exact: true }).waitFor();
  await click(p, "بستن");
  await click(p, "۰ دلگرمی");
  await click(p, "۱ دلگرمی");
  await p.getByText("۰ دلگرمی").waitFor();
  await click(p, "۰ پاسخ");
  await fill(p, "reply", "آفرین!");
  await click(p, "ارسال پاسخ");
  await p.getByText("آفرین!").waitFor();
  await click(p, "ذخیره منبع");
  await p.getByRole("button", { name: "حذف از ذخیره‌ها" }).waitFor();
  await click(p, "منابع");
  await click(p, "ذخیره‌های من");
  await p.getByText("کتاب اول").waitFor();
  await click(p, "مرور هوشمند");
  await click(p, "کارت جدید");
  await fill(p, "question", "دو به علاوهٔ دو؟");
  await fill(p, "answer", "چهار");
  await click(p, "ساخت کارت");
  await click(p, "دیدن پاسخ");
  await click(p, "بلدم · ۱ روز دیگر");
  await p.getByText("مرور امروز تمام شد").waitFor();
  await catchErrors(p);
  await click(p, "تایمر تمرکز");
  await click(p, "شروع تمرکز");
  await p.waitForTimeout(1300);
  assert.ok((await p.locator(".timer strong").innerText()).includes("۲۴:"));
  await click(p, "مکث");
  await click(p, "بستن");
  await click(p, "خروج از حساب");
  await fill(p, "login", "owner");
  await fill(p, "password", "Password_45");
  await click(p, "ورود");
  await p.locator(".hero").waitFor();
  await catchErrors(p);
  console.log(
    "Passed browser registration, invite, member sign-up, Persian input, edit, privacy, reports, photo, community, library, review, timer and login",
  );
} catch (e) {
  console.error(e);
  for (const p of browser.contexts().flatMap((c) => c.pages()))
    console.error((await p.locator("body").innerText()).slice(0, 650));
  throw e;
} finally {
  await browser.close();
  s.close();
  db.close();
}
