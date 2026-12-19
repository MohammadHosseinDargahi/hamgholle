import { catalog, saturday, quest } from "../hamgholle/src/rules.js";
import { check, stats, today } from "./model.js";
export function prepareGames(db) {
  db.exec(`
 CREATE TABLE IF NOT EXISTS closet(member INTEGER REFERENCES members(id),item TEXT, price INTEGER NOT NULL, worn INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(member,item));
 CREATE TABLE IF NOT EXISTS races(id INTEGER PRIMARY KEY AUTOINCREMENT, sender INTEGER REFERENCES members(id), receiver INTEGER REFERENCES members(id), invited INTEGER NOT NULL,start INTEGER, status TEXT NOT NULL);
 CREATE INDEX IF NOT EXISTS outgoing ON races(sender,invited);
 CREATE INDEX IF NOT EXISTS incoming ON races(receiver,invited);
 CREATE TABLE IF NOT EXISTS focus(member INTEGER PRIMARY KEY REFERENCES members(id),session TEXT,expires INTEGER NOT NULL);
 `);
}
function coins(r, goal) {
  return r.minutes >= goal ? 10 : r.minutes >= 10 ? 5 : 0;
}
export function wallet(db, member, goal, day) {
  const ledger = db
    .prepare("SELECT minutes,day FROM reports WHERE member=? AND day<=?")
    .all(member, day);
  const earned = ledger
    .filter((r) => r.day < day)
    .reduce((n, r) => n + coins(r, goal), 0);
  const pending = ledger
    .filter((r) => r.day === day)
    .reduce((n, r) => n + coins(r, goal), 0);
  const closed = ledger.filter((r) => r.day < day && r.minutes >= 10).length;
  const claimed = db
    .prepare("SELECT COUNT(*) n FROM chests WHERE member=?")
    .get(member).n;
  const items = db
    .prepare("SELECT item,price,worn FROM closet WHERE member=?")
    .all(member);
  return {
    closed,
    claimed,
    available: Math.floor(closed / 5) - claimed,
    balance: earned + 15 * claimed - items.reduce((n, x) => n + x.price, 0),
    pending,
    owned: items.map((x) => x.item),
    worn: items.filter((x) => x.worn).map((x) => x.item),
  };
}
export function equip(db, u, b, day = today()) {
  const item = catalog.find((x) => x.id === b.item);
  check(item, "این وسیله پیدا نشد.");
  const w = wallet(db, u.id, u.goal, day);
  if (b.buy === true) {
    check(!w.owned.includes(item.id), "این وسیله را قبلاً خریده‌ای.");
    check(w.balance >= item.price, "سکهٔ کافی نداری.");
    db.prepare("INSERT INTO closet(member,item,price) VALUES(?,?,?)").run(
      u.id,
      item.id,
      item.price,
    );
  } else check(w.owned.includes(item.id), "اول این وسیله را بخر.");
  for (const x of catalog.filter((x) => x.group === item.group)) {
    db.prepare("UPDATE closet SET worn=? WHERE member=? AND item=?").run(
      +(x.id === item.id && b.wear !== false),
      u.id,
      x.id,
    );
  }
}
export function presence(db, u, sid, b, now = Date.now()) {
  if (b.seconds === 0)
    db.prepare("DELETE FROM focus WHERE member=? AND session=?").run(u.id, sid);
  else if (b.seconds !== undefined) {
    check(Number.isInteger(b.seconds) && b.seconds >= 1 && b.seconds <= 3600);
    db.prepare("INSERT OR REPLACE INTO focus VALUES(?,?,?)").run(
      u.id,
      sid,
      now + Math.min(b.seconds * 1000, 70000),
    );
  }
  return occupants(db, u.club, now);
}
export function occupants(db, club, now = Date.now()) {
  return db
    .prepare(
      `SELECT m.id,m.name,m.avatar, CASE WHEN m.visible=1 THEN p.version END version FROM focus f
 JOIN sessions s ON s.code=f.session AND s.member=f.member JOIN members m ON m.id=f.member
 LEFT JOIN profiles p ON m.id=p.member WHERE f.expires>? AND s.expires>? AND m.club=? AND m.active=1 ORDER BY m.id`,
    )
    .all(now, now, club);
}
function eligible(db, club, id) {
  return db
    .prepare(
      "SELECT id,name,goal,avatar FROM members WHERE id=? AND active=1 AND visible=1 AND club=?",
    )
    .get(id, club);
}
function races(db, id, day) {
  return db
    .prepare(
      `SELECT r.* FROM races r JOIN members a ON r.sender=a.id JOIN members b ON r.receiver=b.id
 WHERE (r.sender=? OR r.receiver=?) AND a.active=1 AND b.active=1 AND a.visible=1 AND b.visible=1 AND a.club=b.club AND
 ((r.status='waiting' AND r.invited>=?) OR r.status='accepted') ORDER BY r.id DESC`,
    )
    .all(id, id, day - 1);
}
function busy(db, id, day) {
  return races(db, id, day).some((r) => r.start !== null && r.start + 3 > day);
}
export function race(db, u, b, day = today()) {
  const me = u.id,
    club = u.club;
  check(eligible(db, club, me), "برای رقابت، نمایش در رتبه‌بندی را فعال کن.");
  const end = db
    .prepare("SELECT start+days AS end FROM clubs WHERE id=?")
    .get(club).end;
  check(day + 3 <= end, "برای رقابت سه روز کامل تا پایان دوره لازم است.");
  if (b.action === "invite") {
    check(
      Number.isSafeInteger(b.to) && b.to !== me && eligible(db, club, b.to),
      "این هم‌گروهی در دسترس نیست.",
    );
    check(
      !busy(db, me, day) && !busy(db, b.to, day),
      "یکی از شما در حال رقابت است.",
    );
    check(
      !races(db, me, day).some(
        (r) => !r.start && (r.sender === b.to || r.receiver === b.to),
      ),
      "دعوت باز دارید.",
    );
    check(
      db
        .prepare("SELECT COUNT(*) n FROM races WHERE sender=? AND invited=?")
        .get(me, day).n < 3,
      "سقف سه دعوت امروز پر شد.",
    );
    db.prepare(
      "INSERT INTO races(sender,receiver,invited,status) VALUES(?,?,?,'waiting')",
    ).run(me, b.to, day);
    return;
  }
  const r = races(db, me, day).find(
    (r) => r.id === b.id && r.status === "waiting",
  );
  check(r, "این دعوت دیگر باز نیست.");
  if (b.action === "cancel") {
    db.prepare("UPDATE races SET status='closed' WHERE id=?").run(r.id);
    return;
  }
  check(
    b.action === "accept" && r.receiver === me,
    "دعوت باید توسط طرف مقابل پذیرفته شود.",
    403,
  );
  check(
    !busy(db, me, day) && !busy(db, r.sender, day),
    "یکی از شما در حال رقابت است.",
  );
  db.prepare("UPDATE races SET start=?,status='accepted' WHERE id=?").run(
    day,
    r.id,
  );
  db.prepare(
    "UPDATE races SET status='closed' WHERE status='waiting' AND (sender IN (?,?) OR receiver IN (?,?))",
  ).run(me, r.sender, me, r.sender);
}
export function optOut(db, id) {
  db.prepare(
    "UPDATE races SET status='closed' WHERE (sender=? OR receiver=?) AND status IN ('waiting','accepted')",
  ).run(id, id);
}
export function games(db, user, data, byMember, members) {
  const { day, me, club, reports, board } = data;
  const ranking = new Map(members.map((m) => [m.id, m]));
  const week = saturday(day);
  const score = (id, first, length) =>
    stats(
      (byMember.get(id) || []).filter(
        (r) => r.day >= first && r.day < first + length,
      ),
      ranking.get(id).goal,
      day,
    ).xp;
  for (const m of board) {
    m.week = score(m.id, week, 7);
    m.previous = score(m.id, week - 7, 7);
  }
  data.play = {
    ...wallet(db, me.id, me.goal, day),
    week: score(me.id, week, 7),
    previous: score(me.id, week - 7, 7),
    target: quest(reports, me.goal, day),
    days: reports.filter((r) => r.minutes >= 10).length,
    room: occupants(db, club.id),
    races: races(db, me.id, day)
      .filter((r) => r.start !== null || day + 3 <= club.start + club.days)
      .map((r) => {
        const other = r.sender === me.id ? r.receiver : r.sender;
        return {
          id: r.id,
          other,
          incoming: r.receiver === me.id,
          start: r.start,
          invited: r.invited,
          mine: r.start === null ? 0 : score(me.id, r.start, 3),
          theirs: r.start === null ? 0 : score(other, r.start, 3),
        };
      }),
  };
}
