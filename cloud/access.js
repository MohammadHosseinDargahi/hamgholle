import { Buffer } from "node:buffer";
import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { check, token, digest, atomic } from "./model.js";
const hash = promisify(scrypt);
const derive = async (password, salt) =>
  (
    await hash(password, salt, 64, {
      N: 32768,
      r: 8,
      p: 2,
      maxmem: 64 * 1024 * 1024,
    })
  ).toString("hex");
export function prepareAccess(db) {
  db.exec(`
 CREATE TABLE IF NOT EXISTS recovery(member INTEGER PRIMARY KEY REFERENCES members(id), fingerprint TEXT NOT NULL UNIQUE);
 CREATE TABLE IF NOT EXISTS club_policy(club INTEGER PRIMARY KEY REFERENCES clubs(id), locked INTEGER NOT NULL DEFAULT 0, capacity INTEGER NOT NULL DEFAULT 0, notice TEXT NOT NULL DEFAULT '');
 CREATE INDEX IF NOT EXISTS member_sessions ON sessions(member,expires);
 CREATE TABLE IF NOT EXISTS alert_devices(session TEXT PRIMARY KEY REFERENCES sessions(code) ON DELETE CASCADE, endpoint TEXT UNIQUE NOT NULL, keys TEXT NOT NULL, lessons INTEGER NOT NULL, daily INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS alert_log(session TEXT REFERENCES alert_devices(session) ON DELETE CASCADE, event TEXT, expires INTEGER NOT NULL, PRIMARY KEY(session,event));
 `);
}
export function accessInfo(db, user) {
  return {
    enabled: !!user.pass,
    hasKey: !!db.prepare("SELECT 1 FROM recovery WHERE member=?").get(user.id),
    sessions: db
      .prepare("SELECT count(*) n FROM sessions WHERE member=? AND expires>?")
      .get(user.id, Date.now()).n,
  };
}
export function policy(db, club) {
  return (
    db
      .prepare("SELECT locked,capacity,notice FROM club_policy WHERE club=?")
      .get(club) || { locked: 0, capacity: 0, notice: "" }
  );
}
export function seats(db, club, reactivate = false) {
  const p = policy(db, club);
  check(reactivate || !p.locked, "عضوگیری این چالش فعلاً بسته است.");
  check(
    !p.capacity ||
      db
        .prepare("SELECT COUNT(*) n FROM members WHERE active=1 AND club=?")
        .get(club).n < p.capacity,
    "ظرفیت چالش پر است.",
  );
}
export function configure(db, u, b) {
  check(u.admin, "فقط مدیر گروه دسترسی دارد.", 403);
  check(
    typeof b.locked === "boolean" &&
      Number.isInteger(b.capacity) &&
      b.capacity >= 0 &&
      b.capacity <= 500 &&
      typeof b.notice === "string" &&
      b.notice.length <= 240 &&
      !/[\u0000-\u0009\u000b-\u001f\u202a-\u202e\u2066-\u2069]/.test(b.notice),
    "اطلاعات تنظیمات معتبر نیست.",
  );
  check(
    !b.capacity ||
      db
        .prepare("SELECT COUNT(*) n FROM members WHERE club=? AND active=1")
        .get(u.club).n <= b.capacity,
    "ظرفیت از تعداد اعضای فعال کمتر است.",
  );
  db.prepare(
    "INSERT INTO club_policy(club,locked,capacity,notice) VALUES (?,?,?,?) ON CONFLICT(club) DO UPDATE SET locked=excluded.locked,capacity=excluded.capacity,notice=excluded.notice",
  ).run(u.club, +b.locked, b.capacity, b.notice.trim());
}
export function validPassword(password) {
  check(
    typeof password === "string" &&
      password.length >= 8 &&
      password.length <= 128,
    "رمز باید بین ۸ تا ۱۲۸ نویسه باشد.",
  );
}
export async function passHash(password) {
  validPassword(password);
  const salt = token();
  return salt + "." + (await derive(password, salt));
}
export async function matches(password, pass) {
  validPassword(password);
  const [salt, expected] = pass?.split(".") || [token(), ""];
  const actual = await derive(password, salt);
  return (
    !!expected && timingSafeEqual(Buffer.from(expected), Buffer.from(actual))
  );
}
function revoke(db, id, sid = "") {
  db.prepare("DELETE FROM sessions WHERE member=? AND code<>?").run(id, sid);
  db.prepare("DELETE FROM focus WHERE member=? AND session<>?").run(id, sid);
}
function updatePass(db, id, pass) {
  revoke(db, id);
  db.prepare("DELETE FROM recovery WHERE member=?").run(id);
  db.prepare("UPDATE members SET pass=? WHERE id=?").run(pass, id);
}
export async function recover(db, b, session) {
  const message = "نام کاربری یا کد بازیابی معتبر نیست.";
  check(typeof b.login === "string" && typeof b.recovery === "string", message);
  const key = b.recovery.toLowerCase().replace(/[-\s]/g, "");
  check(/^[0-9a-f]{32}$/.test(key), message);
  const pass = await passHash(b.password);
  return atomic(db, () => {
    const found = db
      .prepare(
        "SELECT m.id FROM members m JOIN recovery r ON m.id=r.member WHERE m.active=1 AND m.login=? AND r.fingerprint=?",
      )
      .get(b.login.trim(), digest(key));
    check(found, message);
    updatePass(db, found.id, pass);
    return session(found.id);
  });
}
export async function security(db, u, b, sid, lookup, session) {
  check(u.pass && (await matches(b.current, u.pass)), "رمز فعلی درست نیست.");
  const next = b.action === "password" ? await passHash(b.password) : null;
  return atomic(db, () => {
    const current = lookup();
    check(
      current?.id === u.id && current.pass === u.pass,
      "دوباره وارد حساب شو.",
      401,
    );
    if (next) {
      check(b.current !== b.password, "رمز جدید باید با رمز فعلی متفاوت باشد.");
      updatePass(db, u.id, next);
      return session(u.id);
    }
    if (b.action === "others") {
      revoke(db, u.id, sid);
      return {};
    }
    check(b.action === "key");
    const raw = randomBytes(16).toString("hex");
    db.prepare(
      "INSERT OR REPLACE INTO recovery(member,fingerprint) VALUES(?,?)",
    ).run(u.id, digest(raw));
    return { recoveryKey: raw.match(/.{4}/g).join("-") };
  });
}
