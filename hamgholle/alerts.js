import { check, today } from "./model.js";
import { stamp } from "./src/plan-rules.js";
const providers = new Set([
  "fcm.googleapis.com",
  "updates.push.services.mozilla.com",
  "web.push.apple.com",
  "push.services.mozilla.com",
]);
export function alertState(db, sid, publicKey) {
  const prefs = db
    .prepare("SELECT lessons,daily FROM alert_devices WHERE session=?")
    .get(sid);
  return { publicKey: publicKey || null, ...prefs };
}
function validEndpoint(endpoint) {
  if (
    typeof endpoint !== "string" ||
    endpoint.length > 2048 ||
    !URL.canParse(endpoint)
  )
    return false;
  const url = new URL(endpoint);
  return (
    url.protocol === "https:" &&
    !url.port &&
    !url.username &&
    !url.password &&
    !url.hash &&
    (providers.has(url.hostname) ||
      url.hostname.endsWith(".notify.windows.com") ||
      url.hostname.endsWith(".push.apple.com"))
  );
}
export function setAlerts(db, sid, b, enabled) {
  if (b.action === "disable") {
    db.prepare("DELETE FROM alert_devices WHERE session=?").run(sid);
    return;
  }
  check(enabled, "سرویس اعلان روی این سرور فعال نیست.");
  const { lessons, daily, subscription } = b;
  check(
    typeof lessons === "boolean" &&
      Number.isInteger(daily) &&
      (daily === -1 || (daily >= 180 && daily < 1620)) &&
      (lessons || daily !== -1),
    "نوع اعلان را انتخاب کن.",
  );
  const { endpoint, keys } = subscription || {};
  check(validEndpoint(endpoint), "این سرویس اعلان پشتیبانی نمی‌شود.");
  check(
    typeof keys?.auth === "string" &&
      typeof keys?.p256dh === "string" &&
      /^[\w-]{22}$/.test(keys.auth) &&
      /^[\w-]{87}$/.test(keys.p256dh),
    "اشتراک اعلان معتبر نیست.",
  );
  const same = db
    .prepare("SELECT endpoint FROM alert_devices WHERE session=?")
    .get(sid);
  if (same?.endpoint !== endpoint)
    db.prepare("DELETE FROM alert_devices WHERE session=? OR endpoint=?").run(
      sid,
      endpoint,
    );
  db.prepare(
    "INSERT INTO alert_devices VALUES(?,?,?,?,?) ON CONFLICT(session) DO UPDATE SET lessons=excluded.lessons,daily=excluded.daily,keys=excluded.keys",
  ).run(
    sid,
    endpoint,
    JSON.stringify({ auth: keys.auth, p256dh: keys.p256dh }),
    +lessons,
    daily,
  );
}
export async function dispatch(db, send, now = Date.now()) {
  const day = today(now);
  db.prepare("DELETE FROM alert_log WHERE expires<=?").run(now);
  db.prepare("DELETE FROM sessions WHERE expires<=?").run(now);
  const devices = db
    .prepare(
      `SELECT a.*,m.id AS member,c.start+c.days AS stop FROM alert_devices a JOIN sessions s ON s.code=a.session JOIN members m ON m.id=s.member JOIN clubs c ON c.id=m.club WHERE m.active=1 AND c.demo=0 AND c.start+c.days>?`,
    )
    .all(day);
  for (const d of devices) {
    const jobs = [];
    if (
      d.daily !== -1 &&
      !db
        .prepare("SELECT 1 FROM reports WHERE member=? AND day=?")
        .get(d.member, day)
    ) {
      jobs.push(["daily-" + day, stamp(day, d.daily), "daily"]);
    }
    if (d.lessons) {
      const list = db
        .prepare(
          "SELECT id,day,start,lead FROM plans WHERE member=? AND day BETWEEN ? AND ? AND rating IS NULL AND lead>=0",
        )
        .all(d.member, day, day + 1);
      for (const p of list)
        jobs.push([
          "plan-" + p.id + "-" + p.day + "-" + p.start,
          stamp(p.day, p.start - p.lead),
          "plan",
        ]);
    }
    for (const [event, due, kind] of jobs) {
      if (now < due || now >= due + 5 * 60000 || !validEndpoint(d.endpoint))
        continue;
      if (
        !db
          .prepare(
            "SELECT 1 FROM alert_devices WHERE session=? AND endpoint=? AND daily=? AND lessons=?",
          )
          .get(d.session, d.endpoint, d.daily, d.lessons)
      )
        break;
      const claim = db
        .prepare("INSERT OR IGNORE INTO alert_log VALUES(?,?,?)")
        .run(d.session, event, due + 86400000);
      if (!claim.changes) continue;
      try {
        await send(
          { endpoint: d.endpoint, keys: JSON.parse(d.keys) },
          JSON.stringify({ kind }),
          { TTL: 300, timeout: 8000 },
        );
      } catch (e) {
        if ([404, 410].includes(e.statusCode))
          db.prepare(
            "DELETE FROM alert_devices WHERE session=? AND endpoint=?",
          ).run(d.session, d.endpoint);
        else if (!e.statusCode || e.statusCode === 429 || e.statusCode >= 500)
          db.prepare("DELETE FROM alert_log WHERE session=? AND event=?").run(
            d.session,
            event,
          );
        if (![404, 410].includes(e.statusCode))
          console.warn("Push delivery failed", e.statusCode || "offline");
      }
    }
  }
}
export async function startAlerts(db, preview, env = process.env) {
  if (preview || !env.VAPID_PUBLIC_KEY) return null;
  check(
    env.SECURE_COOKIE === "1" && env.VAPID_PRIVATE_KEY && env.VAPID_SUBJECT,
    "برای اعلان، HTTPS و تنظیمات VAPID ضروری‌اند.",
  );
  const web = (await import("web-push")).default;
  web.setVapidDetails(
    env.VAPID_SUBJECT,
    env.VAPID_PUBLIC_KEY,
    env.VAPID_PRIVATE_KEY,
  );
  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      await dispatch(db, web.sendNotification.bind(web));
    } catch {
      console.warn("Push dispatcher unavailable");
    } finally {
      running = false;
    }
  };
  const timer = setInterval(tick, 30000);
  timer.unref();
  return env.VAPID_PUBLIC_KEY;
}
