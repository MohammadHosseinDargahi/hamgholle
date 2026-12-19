import { check, today } from "./model.js";
import { clockAt } from "../hamgholle/src/plan-rules.js";
import { wallet } from "./games.js";
export function preparePlanner(db) {
  db.exec(`
 CREATE TABLE IF NOT EXISTS plans(id INTEGER PRIMARY KEY AUTOINCREMENT,member INTEGER NOT NULL REFERENCES members(id),day INTEGER NOT NULL,start INTEGER NOT NULL,length INTEGER NOT NULL,title TEXT NOT NULL,lead INTEGER NOT NULL,actual INTEGER,rating INTEGER);
 CREATE INDEX IF NOT EXISTS personal_plans ON plans(member,day,start);
 CREATE TABLE IF NOT EXISTS chests(member INTEGER REFERENCES members(id), milestone INTEGER,PRIMARY KEY(member,milestone));`);
}
export function claim(db, u, b, day = today()) {
  const w = wallet(db, u.id, u.goal, day);
  check(
    w.available > 0 && b.milestone === w.claimed + 1,
    "این صندوق هنوز آماده نیست یا قبلاً باز شده است.",
  );
  db.prepare("INSERT INTO chests VALUES(?,?)").run(u.id, b.milestone);
}
const validMinute = (m) => Number.isInteger(m) && m >= 180 && m < 1620;
export function plan(db, u, b, day = today(), now = clockAt()) {
  const id = u.id;
  const end = db
    .prepare("SELECT start+days stop FROM clubs WHERE id=?")
    .get(u.club).stop;
  let p;
  if (b.action !== "add") {
    check(Number.isSafeInteger(b.id));
    p = db.prepare("SELECT * FROM plans WHERE id=? AND member=?").get(b.id, id);
    check(p, "جلسه پیدا نشد.");
    if (b.action === "delete") {
      db.prepare("DELETE FROM plans WHERE id=? AND member=?").run(p.id, id);
      return;
    }
    if (b.action === "finish") {
      check(
        p.day === day && validMinute(b.actual) && b.actual <= now,
        "شروع واقعی باید در همین روز مطالعه و پیش از زمان فعلی باشد.",
      );
      check(
        Number.isInteger(b.rating) && b.rating >= 1 && b.rating <= 5,
        "تمرکزت را از ۱ تا ۵ مشخص کن.",
      );
      db.prepare(
        "UPDATE plans SET rating=?,actual=? WHERE id=? AND member=?",
      ).run(b.rating, b.actual, p.id, id);
      return;
    }
    check(b.action === "edit" && !p.rating, "تغییر این جلسه ممکن نیست.");
  }
  check(
    Number.isInteger(b.day) && b.day >= day && b.day < end && b.day >= u.joined,
    "روز خارج از بازهٔ چالش است.",
  );
  check(
    validMinute(b.start) &&
      Number.isInteger(b.length) &&
      b.length >= 5 &&
      b.length <= 240 &&
      b.start + b.length <= 1620,
    "مدت باید ۵ تا ۲۴۰ دقیقه باشد و جلسه تا ساعت ۳ بامداد تمام شود.",
  );
  check(
    typeof b.title === "string" &&
      b.title.trim().length >= 2 &&
      b.title.length <= 60 &&
      !/[\x00-\x1f\u202a-\u202e\u2066-\u2069]/.test(b.title),
    "موضوع جلسه باید ۲ تا ۶۰ حرف باشد.",
  );
  check([-1, 0, 5, 15, 30].includes(b.lead));
  const ids =
    b.repeat === true && !p
      ? [0, 1, 2, 3, 4, 5, 6].map((i) => b.day + i).filter((d) => d < end)
      : [b.day];
  for (const d of ids) {
    const daily = db
      .prepare(
        "SELECT start,length FROM plans WHERE member=? AND day=? AND id<>?",
      )
      .all(id, d, p?.id ?? -1);
    check(daily.length < 12, "حداکثر ۱۲ جلسه در هر روز مجاز است.");
    check(
      !daily.some(
        (r) => r.start < b.start + b.length && r.start + r.length > b.start,
      ),
      "این زمان با جلسهٔ دیگری هم‌پوشانی دارد. زمان دیگری را انتخاب کن.",
    );
    if (p)
      db.prepare(
        "UPDATE plans SET day=?,start=?,length=?,title=?,lead=? WHERE id=? AND member=?",
      ).run(d, b.start, b.length, b.title.trim(), b.lead, p.id, id);
    else
      db.prepare(
        "INSERT INTO plans(member,day,start,length,title,lead) VALUES(?,?,?,?,?,?)",
      ).run(id, d, b.start, b.length, b.title.trim(), b.lead);
  }
}
export function planning(db, data, byMember, members) {
  const { me, day, club } = data;
  data.plans = db
    .prepare(
      "SELECT id,day,start,length,lead,title,rating,actual FROM plans WHERE member=? ORDER BY day,start",
    )
    .all(me.id);
  if (!me.admin) return;
  const last = Math.min(day, club.start + club.days - 1);
  const roster = members.filter((m) => m.active);
  data.trends = Array.from(
    { length: Math.min(14, last - club.start + 1) },
    (_, i) => {
      const d = last - Math.min(13, last - club.start) + i;
      const eligible = roster.filter((m) => m.joined <= d);
      let studied = 0,
        goals = 0;
      for (const m of eligible) {
        const r = byMember.get(m.id)?.find((r) => r.day === d);
        if (r?.minutes > 0) studied++;
        if (r?.minutes >= m.goal) goals++;
      }
      return { day: d, total: eligible.length, studied, goals };
    },
  );
}
export function samplePlans(db, owner, day) {
  const insert = db.prepare(
    "INSERT INTO plans(member,day,start,length,title,lead,actual,rating) VALUES(?,?,?,?,?,?,?,?)",
  );
  for (let i = 1; i <= 7; i++) {
    insert.run(owner, day - i, 510, 25, "واژگان زبان", -1, 510, i % 2 ? 5 : 4);
    insert.run(owner, day - i, 1080, 30, "تمرین پایتون", -1, 1080, (i % 3) + 2);
  }
  insert.run(owner, day, 510, 25, "مرور لغت‌های انگلیسی", -1, null, null);
  insert.run(owner, day, 990, 45, "حل تمرین ریاضی", -1, null, null);
  insert.run(owner, day, 1200, 30, "پروژهٔ پایتون", -1, null, null);
  for (let i = 1; i <= 3; i++)
    insert.run(owner, day + i, 510, 25, "مرور لغت‌های انگلیسی", -1, null, null);
}
