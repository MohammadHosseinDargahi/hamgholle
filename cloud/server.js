import { claim, plan } from "./planner.js";
import { circle, leaveCircle } from "./circles.js";
import { photo, profile, social } from "./community.js";
import { presence, equip, race, optOut } from "./games.js";
import {
  security,
  recover,
  configure,
  seats,
  matches,
  passHash,
  validPassword,
} from "./access.js";
import { setAlerts, alertState } from "./alerts.js";
import {
  today,
  token,
  digest,
  invite,
  check,
  state,
  atomic,
  report,
  DAY,
} from "./model.js";
const text = (s, max, min = 1) => {
  check(
    typeof s === "string" &&
      s.trim().length >= min &&
      s.trim().length <= max &&
      !/[\u0000-\u001f\u202a-\u202e]/.test(s),
    "طول یا قالب متن درست نیست.",
  );
  return s.trim();
};
export function api(db) {
  const preview = false,
    publicKey = null;
  const limits = new Map();
  function throttle(ip) {
    const now = Date.now();
    if (limits.size > 2000)
      for (const [key, item] of limits)
        if (item.until < now) limits.delete(key);
    if (!limits.has(ip) || limits.get(ip).until < now)
      limits.set(ip, { until: now + 60000, count: 0 });
    check(
      ++limits.get(ip).count <= 30,
      "درخواست‌ها زیاد شده‌اند. یک دقیقه دیگر امتحان کن.",
      429,
    );
  }
  return async function handle(req) {
    let activeSid;
    const headers = new Headers({
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
      "Cross-Origin-Resource-Policy": "same-origin",
    });
    const send = (obj, status = 200) => {
      if (obj.me) obj.alerts = alertState(db, activeSid, null);
      return Response.json(obj, { status, headers });
    };
    try {
      const path = new URL(req.url).pathname;
      const sid = digest(
        req.headers.get("cookie")?.match(/(?:^|; *)hqs=([\w-]+)/)?.[1] || "",
      );
      activeSid = sid;
      const lookup = () =>
        db
          .prepare(
            "SELECT m.* FROM members m JOIN sessions s ON s.member=m.id WHERE s.code=? AND s.expires>? AND m.active=1",
          )
          .get(sid, Date.now());
      const session = (id) => {
        const key = token();
        activeSid = digest(key);
        db.prepare("DELETE FROM sessions WHERE code=? OR expires<=?").run(
          sid,
          Date.now(),
        );
        if (id)
          db.prepare("INSERT INTO sessions VALUES(?,?,?)").run(
            digest(key),
            id,
            Date.now() + 14 * DAY,
          );
        headers.set(
          "Set-Cookie",
          "hqs=" +
            key +
            "; Path=/; HttpOnly; SameSite=Lax; Max-Age=" +
            (id ? 1209600 : 0) +
            "; Secure",
        );
        return {
          preview,
          ...(id
            ? state(db, db.prepare("SELECT * FROM members WHERE id=?").get(id))
            : {}),
        };
      };
      if (path.startsWith("/api/photo/") && req.method === "GET") {
        const u = lookup();
        check(u, "نیاز به ورود", 401);
        const [, , , id, version] = path.split("/");
        check(version && Number.isSafeInteger(Number(id)));
        const picture = photo(db, u, Number(id), version);
        headers.set("Content-Type", "image/png");
        headers.set("Cross-Origin-Resource-Policy", "same-origin");
        return new Response(picture, { headers });
      }
      if (path === "/api/state" && req.method === "GET") {
        const u = lookup();
        return send({ preview, ...(u ? state(db, u) : {}) });
      }
      check(
        req.method === "POST" &&
          req.headers.get("content-type") === "application/json" &&
          req.headers.get("x-hq") === "1",
        "درخواست نامعتبر است.",
        403,
      );
      const limit = path === "/api/profile" ? 110000 : 6000;
      let body = "";
      if (req.body)
        for await (const chunk of req.body.pipeThrough(
          new TextDecoderStream(),
        )) {
          body += chunk;
          check(body.length <= limit);
        }
      let b;
      try {
        b = JSON.parse(body);
      } catch {}
      check(b && typeof b === "object");
      if (
        [
          "/api/demo",
          "/api/login",
          "/api/register",
          "/api/recover",
          "/api/security",
        ].includes(path)
      )
        throttle(req.headers.get("cf-connecting-ip") || "local");
      if (path === "/api/recover") return send(await recover(db, b, session));
      if (path === "/api/logout") return send(session(null));
      if (path === "/api/register" || path === "/api/login") {
        const login = text(b.login, 32, 3).toLowerCase();
        check(
          /^[a-z0-9_.-]+$/.test(login),
          "نام کاربری باید انگلیسی و حداقل ۳ حرف باشد.",
        );
        validPassword(b.password);
        if (path === "/api/login") {
          const u = db
            .prepare("SELECT * FROM members WHERE login=? AND active=1")
            .get(login);
          const ok = await matches(b.password, u?.pass);
          check(
            ok &&
              db
                .prepare(
                  "SELECT 1 FROM members WHERE id=? AND active=1 AND pass=?",
                )
                .get(u.id, u.pass),
            "نام کاربری یا رمز اشتباه است یا حساب غیرفعال شده است.",
          );
          return send(session(u.id));
        }
        const sandboxOwner = preview && b.create === true;
        const code = sandboxOwner ? "" : digest(text(b.code, 30).toLowerCase());
        const getInvite = () =>
          sandboxOwner
            ? { club: null }
            : db
                .prepare("SELECT * FROM invitations WHERE code=? AND expires>?")
                .get(code, Date.now());
        check(getInvite(), "کد دعوت نامعتبر است یا مهلت آن گذشته است.");
        const pass = await passHash(b.password);
        return send(
          atomic(db, () => {
            const inv = getInvite(),
              day = today();
            check(inv, "کد قبلاً استفاده شده است.");
            check(
              !db.prepare("SELECT 1 FROM members WHERE login=?").get(login),
              "نام کاربری دیگری انتخاب کن.",
            );
            check(
              Number.isInteger(b.goal) && b.goal >= 10 && b.goal <= 720,
              "هدف روزانه باید بین ۱۰ و ۷۲۰ دقیقه باشد.",
            );
            let club = inv.club;
            if (!club) {
              check(
                Number.isInteger(b.days) && b.days >= 7 && b.days <= 100,
                "مدت چالش باید بین ۷ تا ۱۰۰ روز باشد.",
              );
              club = db
                .prepare(
                  "INSERT INTO clubs(title,start,days,demo) VALUES(?,?,?,?)",
                )
                .run(
                  text(b.title, 38),
                  day,
                  b.days,
                  +sandboxOwner,
                ).lastInsertRowid;
            }
            check(
              db
                .prepare("SELECT id FROM clubs WHERE id=? AND start+days>?")
                .get(club, day),
              "چالش به پایان رسیده است.",
            );
            seats(db, club);
            const id = db
              .prepare(
                "INSERT INTO members(club,login,pass,name,avatar,goal,joined,admin,visible) VALUES(?,?,?,?,?,?,?,?,?)",
              )
              .run(
                club,
                login,
                pass,
                text(b.name, 30, 2),
                Math.floor(Math.random() * 12),
                b.goal,
                day,
                +!inv.club,
                +!!b.visible,
              ).lastInsertRowid;
            if (!sandboxOwner)
              db.prepare("DELETE FROM invitations WHERE id=?").run(inv.id);
            return session(id);
          }),
        );
      }
      const u = lookup();
      check(u, "دوباره وارد حساب شو.", 401);
      check(
        b.asMember == null || b.asMember === u.id,
        "حساب در برگه دیگری تغییر کرده است.",
        409,
      );
      if (path === "/api/focus") return send({ room: presence(db, u, sid, b) });
      if (path === "/api/security") {
        const response = await security(db, u, b, sid, lookup, session);
        return send(
          response.me
            ? response
            : { preview, ...state(db, lookup()), ...response },
        );
      }
      const extra = {};
      atomic(db, () => {
        switch (path) {
          case "/api/alerts":
            setAlerts(db, sid, b, !!publicKey);
            break;
          case "/api/policy":
            configure(db, u, b);
            break;
          case "/api/plan":
            plan(db, u, b);
            break;
          case "/api/claim":
            claim(db, u, b);
            break;
          case "/api/circle":
            circle(db, u, b);
            break;
          case "/api/equip":
            equip(db, u, b);
            break;
          case "/api/race":
            race(db, u, b);
            break;
          case "/api/report":
            report(db, u, b);
            break;
          case "/api/profile":
            profile(db, u, b);
            if (!b.visible) optOut(db, u.id);
            check(Number.isInteger(b.avatar) && b.avatar >= 0 && b.avatar < 12);
            db.prepare(
              "UPDATE members SET name=?,visible=?,avatar=? WHERE id=?",
            ).run(text(b.name, 30, 2), +!!b.visible, b.avatar, u.id);
            break;
          case "/api/invite":
            check(u.admin, "فقط مدیر گروه دسترسی دارد.", 403);
            check(
              db
                .prepare("SELECT id FROM clubs WHERE id=? AND start+days>?")
                .get(u.club, today()),
              "چالش به پایان رسیده است.",
            );
            seats(db, u.club);
            extra.code = invite(db, u.club, text(b.label, 30));
            break;
          case "/api/revoke":
            check(u.admin, "فقط مدیر گروه دسترسی دارد.", 403);
            db.prepare("DELETE FROM invitations WHERE id=? AND club=?").run(
              b.id,
              u.club,
            );
            break;
          case "/api/member":
            check(u.admin, "فقط مدیر گروه دسترسی دارد.", 403);
            if (b.active) seats(db, u.club, true);
            check(
              db
                .prepare(
                  "UPDATE members SET active=? WHERE id=? AND club=? AND admin=0",
                )
                .run(+!!b.active, b.id, u.club).changes,
            );
            if (!b.active) {
              optOut(db, b.id);
              leaveCircle(db, b.id);
              db.prepare("DELETE FROM focus WHERE member=?").run(b.id);
            }
            if (!b.active)
              db.prepare("DELETE FROM sessions WHERE member=?").run(b.id);
            break;
          default:
            social(db, u, path, b);
        }
      });
      return send({ preview, ...state(db, lookup()), ...extra });
    } catch (e) {
      if (!e.status) console.error(e);
      return send(
        { error: e.status ? e.message : "خطای سرور. دوباره تلاش کن." },
        e.status || 500,
      );
    }
  };
}
