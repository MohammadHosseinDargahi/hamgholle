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
async function widths(p, name) {
  for (const width of [1320, 768, 390, 320]) {
    await p.setViewportSize({ width, height: 850 });
    await p.waitForTimeout(250);
    const ok = await p.evaluate(
      () =>
        (innerWidth > 1050 ||
          !document.querySelector("aside") ||
          document.querySelector("aside").getBoundingClientRect().left >=
            innerWidth) &&
        document.dir === "rtl" &&
        document.documentElement.scrollWidth <= innerWidth &&
        [...document.querySelectorAll("dialog,form,.managePolicy")].every(
          (n) => n.scrollWidth <= n.clientWidth + 2,
        ),
    );
    assert.ok(ok, width + " " + name);
    if (process.env.SHOTS && [320, 1320].includes(width))
      await p.screenshot({ path: "../v15-" + name + width + ".png" });
  }
  await p.setViewportSize({ width: 1320, height: 850 });
}
try {
  const p = await tab(1320);
  await p.locator(".auth").waitFor();
  await widths(p, "login");
  await register(p, invite(db, null, "owner"), "pilot", true);
  await click(p, "کد بازیابی حسابت را بساز");
  await widths(p, "safety");
  await p.getByRole("button", { name: /ساخت کد بازیابی/ }).click();
  await fill(p, "current", "Password_45");
  await click(p, "دریافت کد");
  const code = await p.locator(".safeSecret code").innerText();
  assert.equal(code.length, 39);
  await click(p, "ذخیره کردم");
  await click(p, "بستن");
  await click(p, "مدیریت گروه");
  await fill(p, "capacity", "۲۰");
  await fill(p, "notice", "برنامهٔ مرور جمعه");
  await click(p, "ذخیرهٔ تنظیمات چالش");
  await p.getByText("۱۹ جای خالی").waitFor();
  await widths(p, "manage");
  await click(p, "داشبورد");
  await p.locator(".clubNotice").getByText("برنامهٔ مرور جمعه").waitFor();
  await click(p, "خروج از حساب");
  await click(p, "رمزم را فراموش کردم");
  await widths(p, "reset");
  await fill(p, "login", "pilot");
  await fill(p, "recovery", code);
  await fill(p, "password", "ResetExample15");
  await click(p, "ثبت رمز جدید و ورود");
  await p.locator(".hero").waitFor();
  await click(p, "یادآوری‌ها");
  await p.locator(".deviceSettings").waitFor();
  await widths(p, "device");
  assert.deepEqual(issues, []);
  console.log(
    "Passed RTL sign-in, single-use recovery, group notice and capacity, device preferences",
  );
} finally {
  await browser.close();
  s.close();
  db.close();
}
