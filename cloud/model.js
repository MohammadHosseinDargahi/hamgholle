import { dayPoints } from "../hamgholle/src/rules.js";
import { prepareAccess, accessInfo, policy } from "./access.js";
import { preparePlanner, planning, samplePlans } from "./planner.js";
import { circles, prepareCircles, seedCircles } from "./circles.js";
import { games, prepareGames } from "./games.js";
import { setup, community, seed } from "./community.js";

import { randomBytes, createHash } from "node:crypto";

export const DAY = 86400000,
  ttl = 7 * DAY;
const tehran = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Tehran",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
export function today(now = Date.now()) {
  return Date.parse(tehran.format(now - 3 * 3600000)) / DAY;
}
export function check(ok, message = "درخواست معتبر نیست.", status = 400) {
  if (!ok) throw Object.assign(new Error(message), { status });
}
export const token = () => randomBytes(20).toString("base64url");
export const digest = (t) => createHash("sha256").update(t).digest("hex");
export function init(db) {
  db.exec(` CREATE TABLE IF NOT EXISTS clubs(id INTEGER PRIMARY KEY,title TEXT NOT NULL,start INTEGER NOT NULL,days INTEGER NOT NULL,demo INTEGER DEFAULT 0);
 CREATE TABLE IF NOT EXISTS members(id INTEGER PRIMARY KEY,club INTEGER REFERENCES clubs(id),login TEXT UNIQUE COLLATE NOCASE,pass TEXT,name TEXT NOT NULL,avatar INTEGER,goal INTEGER,joined INTEGER,admin INTEGER DEFAULT 0,active INTEGER DEFAULT 1,visible INTEGER DEFAULT 1);
 CREATE INDEX IF NOT EXISTS roster ON members(club,active);
 CREATE TABLE IF NOT EXISTS invitations(id INTEGER PRIMARY KEY,code TEXT UNIQUE,club INTEGER REFERENCES clubs(id),label TEXT,expires INTEGER);
 CREATE TABLE IF NOT EXISTS sessions(code TEXT PRIMARY KEY,member INTEGER REFERENCES members(id),expires INTEGER);
 CREATE TABLE IF NOT EXISTS reports(member INTEGER REFERENCES members(id),day INTEGER,minutes INTEGER,subject TEXT,note TEXT,late INTEGER, PRIMARY KEY(member,day));`);
  setup(db);
  prepareGames(db);
  prepareCircles(db);
  preparePlanner(db);
  prepareAccess(db);
  return db;
}
export function atomic(db, fn) {
  return db.transaction(fn);
}
export function invite(db, club, label) {
  const code = randomBytes(10).toString("hex");
  db.prepare(
    "INSERT INTO invitations(code,club,label,expires) VALUES(?,?,?,?)",
  ).run(digest(code), club, label, Date.now() + ttl);
  return code;
}
export function stats(reports, goal, day) {
  let xp = 0,
    minutes = 0,
    success = 0,
    streak = 0,
    best = 0,
    leaves = 0,
    used = 0,
    prev;
  for (const r of reports) {
    if (r.day !== prev + 1) streak = 0;
    prev = r.day;
    used += r.late;
    if (!r.minutes) {
      leaves++;
      continue;
    }
    minutes += r.minutes;
    if (r.minutes >= goal) success++;
    xp += dayPoints(r.minutes, goal);
    if (r.minutes >= 10) streak++;
    else streak = 0;
    best = Math.max(streak, best);
  }
  return {
    xp,
    minutes,
    success,
    streak: prev >= day - 1 ? streak : 0,
    best,
    tokens: 2 - used,
    leaves: 2 - leaves,
    studied: reports.length - leaves,
  };
}
export function report(db, user, input, day = today()) {
  const club = db.prepare("SELECT * FROM clubs WHERE id=?").get(user.club);
  const end = club.start + club.days - 1;
  const { minutes, subject, note } = input;
  check(
    Number.isInteger(input.day) &&
      input.day >= user.joined &&
      input.day <= end &&
      input.day <= day,
    "این تاریخ در بازهٔ مجاز نیست.",
  );
  check(
    Number.isInteger(minutes) &&
      minutes >= 0 &&
      minutes <= 960 &&
      (minutes > 0 || input.leave === true),
    "زمان مطالعه باید بین ۱ و ۹۶۰ دقیقه باشد.",
  );
  check(
    typeof subject === "string" &&
      subject.length <= 50 &&
      typeof note === "string" &&
      note.length <= 400,
    "موضوع یا یادداشت طولانی است.",
  );
  const past = input.day < day;
  const all = db
    .prepare("SELECT * FROM reports WHERE member=? ORDER BY day")
    .all(user.id);
  const existing = all.find((r) => r.day === input.day);
  check(
    !past ||
      (day - input.day <= 3 &&
        !existing &&
        input.recover === true &&
        minutes > 0),
    "فقط روز خالیِ سه روز گذشته با ژتون قابل جبران است.",
  );
  const s = stats(all, user.goal, day);
  check(!past || s.tokens > 0, "ژتون جبران نداری.");
  check(
    minutes > 0 || s.leaves > 0 || existing?.minutes === 0,
    "مرخصی‌هایت تمام شده‌اند.",
  );
  db.prepare("INSERT OR REPLACE INTO reports VALUES(?,?,?,?,?,?)").run(
    user.id,
    input.day,
    minutes,
    minutes ? subject.trim() : "",
    minutes ? note.trim() : "",
    +past,
  );
}
export function state(db, user, day = today()) {
  const club = db.prepare("SELECT * FROM clubs WHERE id=?").get(user.club);
  const me = user.id;
  const rows = db
    .prepare(
      "SELECT r.member,r.day,r.minutes,r.late FROM reports r JOIN members m ON r.member=m.id WHERE m.club=? AND m.active=1 ORDER BY day",
    )
    .all(club.id);
  const byMember = Map.groupBy(rows, (r) => r.member);
  const members = db
    .prepare(
      "SELECT id,name,avatar,goal,visible,active,admin,joined FROM members WHERE club=?",
    )
    .all(club.id);
  const board = members
    .filter((m) => m.active && m.visible)
    .map(({ id, name, avatar, goal }) => {
      const { xp, streak } = stats(byMember.get(id) || [], goal, day);
      return { id, name, avatar, xp, streak };
    })
    .sort((a, b) => b.xp - a.xp || a.id - b.id);
  board.forEach(
    (m, i) =>
      (m.rank = i && m.xp === board[i - 1].xp ? board[i - 1].rank : i + 1),
  );
  const reports = db
    .prepare("SELECT * FROM reports WHERE member=? ORDER BY day")
    .all(me);
  const data = {
    policy: policy(db, user.club),
    access: accessInfo(db, user),
    me: members.find((m) => m.id === me),
    club,
    day,
    board,
    reports,
    stats: stats(reports, user.goal, day),
    total: members.filter((m) => m.active).length,
    activeToday: rows.filter((r) => r.day === day && r.minutes > 0).length,
  };
  if (user.admin) {
    data.members = members.map(({ id, name, avatar, active, admin }) => ({
      id,
      name,
      avatar,
      active,
      admin,
      status: !active
        ? "غیرفعال"
        : (byMember.get(id) || []).find((r) => r.day === day)?.minutes === 0
          ? "مرخصی"
          : byMember.get(id)?.at(-1)?.day === day
            ? "گزارش داده"
            : "بدون گزارش",
    }));
    data.invites = db
      .prepare(
        "SELECT id,label,expires FROM invitations WHERE club=? AND expires>? ORDER BY id DESC",
      )
      .all(club.id, Date.now());
  }
  community(db, user, data);
  games(db, user, data, byMember, members);
  data.circles = circles(db, user, day, byMember);
  planning(db, data, byMember, members);
  return data;
}
