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
  p.locator(".journeyTabs").getByRole("button", { name, exact: true }).click();
try {
  const p = await visit(1320);
  const q = await visit(360);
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
  await click(p, "مسیر چالش");
  await click(p, "قلهٔ سپید");
  await p.locator(".tripInfo").getByText("قلهٔ سپید").waitFor();
  await tab(p, "تیم‌ها");
  await p.locator(".teamIntro input").fill("Python 101 هم‌قدم");
  await click(p, "ساخت تیم و عضویت");
  await p.locator(".myTeam").waitFor();
  await click(q, "منو");
  await click(q, "مسیر چالش");
  await tab(q, "تیم‌ها");
  await q
    .locator(".otherTeams section")
    .filter({ hasText: "Python 101" })
    .getByRole("button", { name: "پیوستن به تیم" })
    .click();
  await q.locator(".myTeam").getByText("سارا احمدی").waitFor();
  await p.reload();
  await click(p, "مسیر چالش");
  await tab(p, "تیم‌ها");
  await p.locator(".myTeam").getByText("مهتاب React 18").waitFor();
  await click(q, "خروج از تیم");
  await click(q, "تأیید خروج");
  await q.locator(".myTeam").waitFor({ state: "detached" });
  await tab(p, "گزارش هفته");
  await click(p, "هفتهٔ قبل");
  await p.locator('button[aria-label="هفتهٔ بعد"]:enabled').waitFor();
  const event = p.waitForEvent("download");
  await click(p, "ذخیرهٔ تصویر هفته");
  const file = await event;
  assert.match(file.suggestedFilename(), /\.png$/);
  assert.equal(await file.failure(), null);
  if (process.env.CHECK_ART) await file.saveAs("../report-output.png");
  for (const width of [1320, 1100, 820, 768, 640, 390, 360, 320]) {
    await p.setViewportSize({ width, height: 900 });
    for (const name of ["نقشهٔ صعود", "تیم‌ها", "نشان‌ها", "گزارش هفته"]) {
      await tab(p, name);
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
      assert.ok(
        await p.evaluate(
          () =>
            document.documentElement.scrollWidth <= innerWidth &&
            document.dir === "rtl",
        ),
      );
      if (name === "نقشهٔ صعود")
        assert.ok(
          await p.evaluate(() => {
            const b = [...document.querySelectorAll(".tripStop")].map((n) =>
              n.getBoundingClientRect(),
            );
            return (
              b.length === 6 &&
              b[0].x > b[5].x &&
              b.every((a, i) =>
                b
                  .slice(i + 1)
                  .every(
                    (c) =>
                      Math.abs(a.x - c.x) >= 44 || Math.abs(a.y - c.y) >= 44,
                  ),
              )
            );
          }),
        );
    }
  }
  assert.deepEqual(errors, []);
  console.log(
    "RTL map, teams, achievements and weekly recap at eight widths, two-account membership and PNG export passed",
  );
} finally {
  await browser.close();
  s.close();
  db.close();
}
