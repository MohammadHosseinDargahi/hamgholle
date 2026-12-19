import { Buffer } from "node:buffer";
import { crc32, deflateSync } from "node:zlib";
import { check, today, token } from "./model.js";

export function setup(db) {
  db.exec(`
 CREATE TABLE IF NOT EXISTS profiles(member INTEGER PRIMARY KEY REFERENCES members(id), bio TEXT DEFAULT '', frame INTEGER DEFAULT 0, version TEXT, picture BLOB);
 CREATE TABLE IF NOT EXISTS stories(id INTEGER PRIMARY KEY AUTOINCREMENT, author INTEGER NOT NULL REFERENCES members(id), day INTEGER NOT NULL, body TEXT NOT NULL, mood TEXT, title TEXT, kind TEXT, url TEXT, UNIQUE(author,day));
 CREATE TABLE IF NOT EXISTS replies(id INTEGER PRIMARY KEY AUTOINCREMENT, story INTEGER NOT NULL REFERENCES stories(id) ON DELETE CASCADE, author INTEGER REFERENCES members(id), day INTEGER, body TEXT NOT NULL);
 CREATE INDEX IF NOT EXISTS by_story ON replies(story);
 CREATE TABLE IF NOT EXISTS responses(story INTEGER REFERENCES stories(id) ON DELETE CASCADE, member INTEGER REFERENCES members(id), heart INTEGER DEFAULT 0, saved INTEGER DEFAULT 0, PRIMARY KEY(story,member));
 CREATE TABLE IF NOT EXISTS cards(id INTEGER PRIMARY KEY AUTOINCREMENT, member INTEGER REFERENCES members(id), question TEXT, answer TEXT, stage INTEGER DEFAULT 0, due INTEGER, reviewed INTEGER);
 CREATE INDEX IF NOT EXISTS study_cards ON cards(member,due);
 CREATE INDEX IF NOT EXISTS by_reviewer ON replies(author,day);`);
}
function field(value, max, min = 0) {
  const s = value ?? "";
  check(
    typeof s === "string" &&
      s.trim().length >= min &&
      s.length <= max &&
      !/[\x00-\x08\x0b-\x1f\u202a-\u202e]/.test(s.replaceAll("\r", "")),
    "طول یا قالب متن درست نیست.",
  );
  return s.trim();
}
// The browser sends a fixed size RGB thumbnail. No file names, metadata or original image bytes are retained.
function uint(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
}
function chunk(type, data) {
  const bytes = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([uint(data.length), bytes, uint(crc32(bytes))]);
}
export function png(data) {
  const n = 160;
  check(
    typeof data === "string" &&
      data.length === n * n * 4 &&
      /^[A-Za-z0-9+/]+$/.test(data),
    "عکس معتبر نیست.",
  );
  const pixels = Buffer.from(data, "base64");
  const rows = Buffer.alloc(n * (1 + 3 * n));
  for (let i = 0; i < n; i++)
    pixels.copy(rows, 1 + i * (3 * n + 1), 3 * n * i, 3 * n * (i + 1));
  const header = Buffer.concat([
    uint(n),
    uint(n),
    Buffer.from([8, 2, 0, 0, 0]),
  ]);
  return Buffer.concat([
    Buffer.from("89504e470d0a1a0a", "hex"),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(rows)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}
const unlocks = (db, member) => {
  const studied = db
    .prepare("SELECT COUNT(*) n FROM reports WHERE member=? AND minutes>=10")
    .get(member).n;
  const helpful = db
    .prepare("SELECT COUNT(*) n FROM stories WHERE author=? AND title<>''")
    .get(member).n;
  const reviewed = db
    .prepare(
      "SELECT COUNT(*) n FROM cards WHERE member=? AND reviewed IS NOT NULL",
    )
    .get(member).n;
  return [true, studied >= 3, helpful >= 1, reviewed >= 3];
};
export function profile(db, u, b) {
  const allowed = unlocks(db, u.id),
    frame = b.frame ?? 0;
  check(
    Number.isInteger(frame) && allowed[frame],
    "این قاب هنوز باز نشده است.",
  );
  db.prepare(
    "INSERT INTO profiles(member,bio,frame) VALUES(?,?,?) ON CONFLICT(member) DO UPDATE SET bio=excluded.bio,frame=excluded.frame",
  ).run(u.id, field(b.bio, 120), frame);
  if (b.picture !== undefined) {
    const photo = b.picture === null ? null : png(b.picture);
    db.prepare("UPDATE profiles SET picture=?,version=? WHERE member=?").run(
      photo,
      photo ? token() : null,
      u.id,
    );
  }
}
export function photo(db, u, id, version) {
  const row = db
    .prepare(
      `SELECT p.picture FROM profiles p JOIN members m ON m.id=p.member
 WHERE m.club=? AND m.active=1 AND p.member=? AND p.version=? AND
 (m.id=? OR m.visible=1 OR ?=1 OR EXISTS(SELECT 1 FROM stories WHERE author=m.id)
 OR EXISTS(SELECT 1 FROM replies r JOIN stories s ON s.id=r.story JOIN members a ON a.id=s.author WHERE r.author=m.id AND a.active=1))`,
    )
    .get(u.club, id, version, u.id, u.admin);
  check(row?.picture, "پیدا نشد", 404);
  return row.picture;
}
export function social(db, u, path, b, day = today()) {
  const id = u.id;
  const club = db
    .prepare("SELECT start,days FROM clubs WHERE id=?")
    .get(u.club);
  const active = day >= u.joined && day < club.start + club.days;
  const find = (sid) => {
    check(Number.isSafeInteger(sid));
    const s = db
      .prepare(
        "SELECT s.* FROM stories s JOIN members m ON s.author=m.id WHERE s.id=? AND m.club=? AND m.active=1",
      )
      .get(sid, u.club);
    check(s, "تجربه پیدا نشد.", 404);
    return s;
  };
  switch (path) {
    case "/api/story": {
      check(
        active && b.day === day,
        "روز مطالعه تغییر کرده یا چالش تمام شده است.",
      );
      const body = field(b.body, 600),
        title = field(b.title, 100),
        kind = field(b.kind, 20),
        mood = field(b.mood, 30);
      check(body || title, "تجربه یا نام یک منبع را بنویس.");
      check(["", "پرانرژی", "متمرکز", "خسته", "امیدوار"].includes(mood));
      check(
        !title ||
          ["کتاب", "ویدیو", "دوره", "مقاله", "ابزار", "پادکست"].includes(kind),
        "نوع منبع را انتخاب کن.",
      );
      let url = field(b.url, 600);
      if (url) {
        check(title, "نام منبع را بنویس.");
        let link;
        try {
          link = new URL(url);
        } catch {}
        check(
          link?.protocol === "https:" &&
            !link.username &&
            !link.password &&
            link.hostname.includes("."),
          "فقط پیوند معتبر https قابل ثبت است.",
        );
        url = link.href;
        check(url.length <= 600, "پیوند طولانی است.");
      }
      const old = db
        .prepare("SELECT * FROM stories WHERE author=? AND day=?")
        .get(id, day);
      if (old) {
        check(b.id === old.id, "امروز قبلاً تجربه نوشته‌ای. آن را ویرایش کن.");
        if (old.title !== title || old.url !== url)
          db.prepare("UPDATE responses SET saved=0 WHERE story=?").run(old.id);
        db.prepare(
          "UPDATE stories SET body=?,mood=?,title=?,kind=?,url=? WHERE id=?",
        ).run(body, mood, title, title ? kind : "", url, old.id);
      } else {
        check(!b.id, "تجربه حذف شده است.");
        db.prepare(
          "INSERT INTO stories(author,day,body,mood,title,kind,url) VALUES(?,?,?,?,?,?,?)",
        ).run(id, day, body, mood, title, title ? kind : "", url);
      }
      break;
    }
    case "/api/remove-story": {
      const s = find(b.id);
      check(s.author === id || u.admin, "امکان حذف نداری.", 403);
      db.prepare("DELETE FROM stories WHERE id=?").run(s.id);
      break;
    }
    case "/api/respond": {
      const s = find(b.id);
      const key = b.key;
      check(key === "heart" || key === "saved");
      check(key === "heart" ? s.author !== id : !!s.title);
      check(typeof b.value === "boolean");
      db.prepare(
        "INSERT INTO responses(story,member," +
          key +
          ") VALUES(?,?,?) ON CONFLICT(story,member) DO UPDATE SET " +
          key +
          "=excluded." +
          key,
      ).run(s.id, id, +b.value);
      break;
    }
    case "/api/reply": {
      const s = find(b.id);
      check(active, "چالش تمام شده است.");
      check(
        db
          .prepare("SELECT COUNT(*) n FROM replies WHERE author=? AND day=?")
          .get(id, day).n < 30,
        "سقف ۳۰ پاسخ امروز پر شد.",
      );
      db.prepare(
        "INSERT INTO replies(story,author,day,body) VALUES(?,?,?,?)",
      ).run(s.id, id, day, field(b.body, 240, 1));
      break;
    }
    case "/api/remove-reply": {
      const s = find(b.id);
      const r = db
        .prepare("SELECT * FROM replies WHERE id=? AND story=?")
        .get(b.reply, s.id);
      check(
        r && (r.author === id || u.admin || s.author === id),
        "امکان حذف نداری.",
        403,
      );
      db.prepare("DELETE FROM replies WHERE id=?").run(r.id);
      break;
    }
    case "/api/card": {
      check(
        db.prepare("SELECT COUNT(*) n FROM cards WHERE member=?").get(id).n <
          300,
        "حداکثر ۳۰۰ کارت نگه دار.",
      );
      db.prepare(
        "INSERT INTO cards(member,question,answer,due) VALUES(?,?,?,?)",
      ).run(id, field(b.question, 150, 1), field(b.answer, 400, 1), day);
      break;
    }
    case "/api/review": {
      const c = db
        .prepare("SELECT * FROM cards WHERE member=? AND id=?")
        .get(id, b.id);
      check(
        c && c.due <= day && typeof b.knew === "boolean",
        "این کارت در صف مرور نیست.",
      );
      const stage = b.knew ? Math.min(c.stage + 1, 5) : 0;
      db.prepare(
        "UPDATE cards SET stage=?,due=?,reviewed=? WHERE member=? AND id=?",
      ).run(stage, day + [1, 1, 3, 7, 14, 30][stage], day, id, c.id);
      break;
    }
    case "/api/remove-card":
      check(
        db.prepare("DELETE FROM cards WHERE member=? AND id=?").run(id, b.id)
          .changes,
        "کارت پیدا نشد.",
        404,
      );
      break;
    default:
      check(false, "یافت نشد", 404);
  }
}
export function community(db, user, data) {
  const me = user.id;
  const available = unlocks(db, me);
  const profiles = new Map(
    db
      .prepare(
        "SELECT m.id,m.name,m.avatar,p.bio,p.frame,p.version FROM members m LEFT JOIN profiles p ON p.member=m.id WHERE m.club=? AND m.active=1",
      )
      .all(user.club)
      .map((p) => [p.id, p]),
  );
  const member = profiles.get(me);
  if (!available[member.frame]) member.frame = 0;
  Object.assign(data.me, member, { available });
  for (const m of data.board) Object.assign(m, profiles.get(m.id));
  data.cards = db
    .prepare(
      "SELECT id,question,answer,stage,due,reviewed FROM cards WHERE member=? ORDER BY due,id",
    )
    .all(me);
  const stories = db
    .prepare(
      `SELECT s.*,COALESCE(r.saved,0) saved,COALESCE(r.heart,0) heart,
 (SELECT COUNT(*) FROM responses rr JOIN members a ON rr.member=a.id WHERE rr.story=s.id AND rr.heart=1 AND a.active=1) hearts
 FROM stories s JOIN members m ON m.id=s.author LEFT JOIN responses r ON r.story=s.id AND r.member=?
 WHERE m.club=? AND m.active=1 ORDER BY s.day DESC,s.id DESC`,
    )
    .all(me, user.club);
  const replies = db
    .prepare(
      `SELECT r.* FROM replies r JOIN members a ON r.author=a.id JOIN stories s ON s.id=r.story JOIN members m ON m.id=s.author WHERE m.club=? AND a.active=1 AND m.active=1 ORDER BY r.id`,
    )
    .all(user.club);
  const byStory = Map.groupBy(replies, (r) => r.story);
  data.stories = stories.map((s) => ({
    ...s,
    person: profiles.get(s.author),
    replies: (byStory.get(s.id) || []).map((r) => ({
      ...r,
      person: profiles.get(r.author),
    })),
  }));
  data.teamCount = db
    .prepare(
      "SELECT COUNT(*) n FROM reports r JOIN members m ON r.member=m.id WHERE m.club=? AND m.active=1 AND r.day=? AND r.minutes>=10",
    )
    .get(user.club, data.day).n;
}
export function seed(db, club, day) {
  const ids = db
    .prepare("SELECT id FROM members WHERE club=? ORDER BY id")
    .all(club)
    .map((m) => m.id);
  const add = (i, age, mood, body, title, kind, url = "") =>
    db
      .prepare(
        "INSERT INTO stories(author,day,body,mood,title,kind,url) VALUES(?,?,?,?,?,?,?)",
      )
      .run(ids[i], day - age, body, mood, title, kind, url).lastInsertRowid;
  add(
    3,
    2,
    "امیدوار",
    "گوشی را برای یک جلسه در اتاق دیگر گذاشتم. بعد از چند دقیقه دیگر سراغش نرفتم.",
    "کار عمیق، کال نیوپورت",
    "کتاب",
  );
  add(
    6,
    1,
    "پرانرژی",
    "برای یادگیری واژه‌ها، با هر کلمه یک جمله دربارهٔ روز خودم می‌سازم.",
    "BBC Learning English",
    "ویدیو",
    "https://www.bbc.co.uk/learningenglish",
  );
  add(
    1,
    0,
    "متمرکز",
    "امروز به جای نگاه کردن به جواب، مسئله را روی کاغذ برای یک دوست توضیح دادم. همان‌جا فهمیدم کدام قسمت را بلد نیستم.",
    "جبر خطی تصویری، 3Blue1Brown",
    "دوره",
    "https://www.3blue1brown.com/topics/linear-algebra",
  );
  const last = add(
    2,
    0,
    "امیدوار",
    "امروز تمرکز نداشتم. با خودم قرار گذاشتم فقط ده دقیقه بخوانم. آخرش یک فصل تمام شد! شما برای شروع چه کار می‌کنید؟",
    "عادت‌های اتمی، جیمز کلیر",
    "کتاب",
  );
  db.prepare("INSERT INTO replies(story,author,day,body) VALUES(?,?,?,?)").run(
    last,
    ids[1],
    day,
    "من شب قبل، اولین سؤال فردا را روی میز می‌گذارم.",
  );
  for (const i of [1, 4, 6])
    db.prepare("INSERT INTO responses(story,member,heart) VALUES(?,?,1)").run(
      last,
      ids[i],
    );
  db.prepare("INSERT INTO profiles(member,bio,frame) VALUES(?,?,?)").run(
    ids[2],
    "علاقه‌مند به روان‌شناسی و یادگیری زبان",
    2,
  );
  for (const [q, a] of [
    [
      "مرور فاصله‌دار یعنی چه؟",
      "مرور آموخته‌ها در فاصله‌های زمانی رو به افزایش.",
    ],
    [
      "چطور یادآوری فعال را تمرین کنم؟",
      "کتاب را ببند، سؤال بپرس، از حافظه پاسخ بده و سپس پاسخ را بررسی کن.",
    ],
    [
      "قانون دو دقیقه برای شروع چیست؟",
      "اولین گام یک عادت را تا حدی کوچک کن که انجامش کمتر از دو دقیقه طول بکشد.",
    ],
  ])
    db.prepare(
      "INSERT INTO cards(member,question,answer,due) VALUES(?,?,?,?)",
    ).run(ids[0], q, a, day);
}
