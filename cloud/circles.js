import { check, today } from "./model.js";
import { saturday } from "../hamgholle/src/rules.js";
export function prepareCircles(db) {
  db.exec(`
 CREATE TABLE IF NOT EXISTS circles(id INTEGER PRIMARY KEY AUTOINCREMENT, club INTEGER NOT NULL REFERENCES clubs(id), title TEXT NOT NULL, target INTEGER NOT NULL, UNIQUE(club,title));
 CREATE TABLE IF NOT EXISTS hikers(member INTEGER PRIMARY KEY REFERENCES members(id), circle INTEGER NOT NULL REFERENCES circles(id) ON DELETE CASCADE, since INTEGER NOT NULL);
 CREATE INDEX IF NOT EXISTS in_circle ON hikers(circle);`);
}
export function leaveCircle(db, id) {
  const row = db
    .prepare("DELETE FROM hikers WHERE member=? RETURNING circle")
    .get(id);
  if (row)
    db.prepare(
      "DELETE FROM circles WHERE id=? AND NOT EXISTS(SELECT 1 FROM hikers WHERE circle=?)",
    ).run(row.circle, row.circle);
}
export function circle(db, u, b, day = today()) {
  const { club, id } = u;
  if (b.action === "remove") {
    check(
      u.admin && Number.isSafeInteger(b.id),
      "فقط مدیر می‌تواند تیم را حذف کند.",
      403,
    );
    check(
      db.prepare("DELETE FROM circles WHERE club=? AND id=?").run(club, b.id)
        .changes,
      "تیم پیدا نشد.",
    );
    return;
  }
  const current = db
    .prepare("SELECT circle FROM hikers WHERE member=?")
    .get(id);
  if (b.action === "leave") {
    check(current && current.circle === b.id, "عضویت تغییر کرده است.");
    return leaveCircle(db, id);
  }
  check(!current, "در هر زمان فقط عضو یک تیم می‌شوی.");
  check(
    db
      .prepare("SELECT 1 FROM clubs WHERE id=? AND start+days>?")
      .get(club, day),
    "چالش تمام شده است.",
  );
  let cid = b.id;
  if (b.action === "create") {
    check(
      typeof b.title === "string" &&
        b.title.length <= 32 &&
        !/[\x00-\x1f\u202a-\u202e\u2066-\u2069]/.test(b.title),
      "نام تیم معتبر نیست.",
    );
    const title = b.title.trim().replace(/\s+/g, " ");
    check(
      title.length >= 2 &&
        /[\p{L}\p{N}]/u.test(title) &&
        [3, 6, 12, 18, 24].includes(b.target),
      "نام یا هدف تیم را بررسی کن.",
    );
    check(
      !db
        .prepare("SELECT 1 FROM circles WHERE club=? AND title=?")
        .get(club, title),
      "این نام قبلاً انتخاب شده.",
    );
    cid = db
      .prepare("INSERT INTO circles(club,title,target) VALUES(?,?,?)")
      .run(club, title, b.target).lastInsertRowid;
  } else {
    check(
      b.action === "join" &&
        Number.isSafeInteger(cid) &&
        db
          .prepare("SELECT 1 FROM circles WHERE club=? AND id=?")
          .get(club, cid),
      "این تیم در دسترس نیست.",
    );
    check(
      db.prepare("SELECT COUNT(*) n FROM hikers WHERE circle=?").get(cid).n < 6,
      "ظرفیت تیم پر شده است.",
    );
  }
  db.prepare("INSERT INTO hikers VALUES(?,?,?)").run(id, cid, day);
}
export function circles(db, user, day, byMember) {
  const rows = db
    .prepare(
      `SELECT c.id,c.title,c.target,h.since,m.id AS person,m.name,m.avatar FROM circles c JOIN hikers h ON h.circle=c.id
 JOIN members m ON m.id=h.member AND m.club=c.club AND m.active=1 WHERE c.club=? ORDER BY c.id DESC, h.since,m.id`,
    )
    .all(user.club);
  const week = saturday(day);
  return [...Map.groupBy(rows, (r) => r.id).values()].map((team) => {
    const { id, title, target } = team[0];
    const info = { id, title, target, count: team.length };
    if (team.some((r) => r.person === user.id)) {
      info.roster = team.map((r) => ({
        id: r.person,
        name: r.name,
        avatar: r.avatar,
      }));
      info.steps = team.reduce(
        (sum, r) =>
          sum +
          (byMember.get(r.person) || []).filter(
            (x) =>
              x.day >= Math.max(week, r.since) &&
              x.day <= day &&
              x.minutes >= 10,
          ).length,
        0,
      );
    }
    return info;
  });
}
export function seedCircles(db, club, day) {
  const members = db
    .prepare("SELECT * FROM members WHERE club=? ORDER BY id")
    .all(club);
  for (const [i, title] of [
    "کافه زبان",
    "کارگاه پایتون",
    "کتاب‌خوان‌ها",
  ].entries()) {
    const at = i * 3 + 1;
    circle(
      db,
      members[at],
      { action: "create", title, target: [12, 18, 6][i] },
      day - 7,
    );
    const { id } = db
      .prepare("SELECT id FROM circles WHERE club=? AND title=?")
      .get(club, title);
    for (const m of members.slice(at + 1, at + 3))
      circle(db, m, { action: "join", id }, day - 7);
  }
}
