import React, { useState } from "react";
import {
  Heart,
  MessageCircle,
  Send,
  Trash2,
  Bookmark,
  BookOpen,
  ExternalLink,
  ChevronLeft,
  PencilLine,
  Plus,
  Camera,
  CheckCircle2,
  LockKeyhole,
  Layers3,
  Mountain,
  NotebookPen,
  GraduationCap,
  PlayCircle,
  Headphones,
  Library,
  PenLine,
} from "lucide-react";
import { Avatar, Modal, num, range, date } from "./common";
import "./community.css";
const kinds = ["کتاب", "دوره", "مقاله", "ویدیو", "ابزار", "پادکست"];
const moods = { پرانرژی: "⚡", متمرکز: "🎯", خسته: "🌙", امیدوار: "🌱" };
const frames = ["ساده", "سپیده‌دم", "جنگل", "شفق"];
const requirements = [
  "همیشه باز",
  "۳ روز مطالعهٔ ۱۰ دقیقه‌ای",
  "معرفی یک منبع",
  "مرور ۳ کارت متفاوت",
];
const face = (p) => <Avatar m={p} size={42} />;
function By({ p, visit, desc }) {
  return (
    <button className="by" onClick={() => visit(p)}>
      {face(p)}
      <span>
        <bdi>{p.name}</bdi>
        <small>{desc}</small>
      </span>
    </button>
  );
}
export function identity(m) {
  return m.version
    ? "/api/photo/" + m.id + "/" + m.version
    : "/person" + m.avatar + ".svg";
}
async function crop(file) {
  if (
    !file ||
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size > 8 * 1024 * 1024
  )
    throw Error();
  const img = await createImageBitmap(file);
  const side = Math.min(img.width, img.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 160;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#eaf1ff";
  ctx.fillRect(0, 0, 160, 160);
  ctx.drawImage(
    img,
    (img.width - side) / 2,
    (img.height - side) / 2,
    side,
    side,
    0,
    0,
    160,
    160,
  );
  img.close();
  const bytes = ctx.getImageData(0, 0, 160, 160).data;
  let rgb = "";
  for (let i = 0; i < bytes.length; i += 4)
    rgb += String.fromCharCode(bytes[i], bytes[i + 1], bytes[i + 2]);
  return { picture: btoa(rgb), preview: canvas.toDataURL() };
}
export function Personal({ data, run, busy }) {
  const { me } = data;
  const [choice, set] = useState({ avatar: me.avatar, frame: me.frame || 0 }),
    [reading, read] = useState(false),
    [warning, warn] = useState("");
  const src =
    choice.preview ||
    (choice.picture === null
      ? "/person" + choice.avatar + ".svg"
      : identity(me));
  const choose = (avatar) => {
    warn("");
    set({ ...choice, avatar, picture: null, preview: "" });
  };
  return (
    <form
      className="profileForm"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.target);
        run("profile", {
          name: f.get("name"),
          bio: f.get("bio"),
          visible: !!f.get("visible"),
          frame: choice.frame,
          picture: choice.picture,
          avatar: choice.avatar,
        });
      }}
    >
      <div className="portrait row">
        <img
          className={"avatar ring" + choice.frame}
          width={74}
          height={74}
          src={src}
          alt="پیش‌نمایش عکس"
        />
        <div>
          <label className="upload">
            <Camera size={17} />
            انتخاب عکس
            <input
              type="file"
              aria-label="انتخاب عکس"
              accept="image/png,image/jpeg,image/webp"
              disabled={reading}
              onChange={async (e) => {
                const file = e.target.files[0];
                if (!file) return;
                e.target.value = "";
                read(true);
                warn("");
                try {
                  const pic = await crop(file);
                  set((c) => ({ ...c, ...pic }));
                } catch {
                  warn("عکس JPG، PNG یا WebP تا ۸ مگابایت انتخاب کن.");
                } finally {
                  read(false);
                }
              }}
            />
          </label>
          {choice.preview || (me.version && choice.picture !== null) ? (
            <button
              type="button"
              className="link"
              onClick={() => choose(choice.avatar)}
            >
              حذف عکس
            </button>
          ) : (
            <small>یا یکی از آواتارها را انتخاب کن</small>
          )}
        </div>
      </div>
      {warning && (
        <span role="alert" className="error">
          {warning}
        </span>
      )}
      <div className="avatars">
        {range(12).map((i) => (
          <button
            key={i}
            type="button"
            aria-label={"تصویر " + num(i + 1)}
            disabled={reading}
            className={src === "/person" + i + ".svg" ? "picked" : ""}
            onClick={() => choose(i)}
          >
            <Avatar m={{ avatar: i }} />
          </button>
        ))}
      </div>
      <div>
        <b>قاب‌های جایزه</b>
        <div className="frameList">
          {frames.map((f, i) => (
            <button
              type="button"
              className={i === choice.frame ? "sel" : ""}
              key={f}
              aria-pressed={i === choice.frame}
              disabled={!me.available[i]}
              onClick={() => set({ ...choice, frame: i })}
            >
              <i className={"ring" + i} />
              {f}
              {!me.available[i] && <LockKeyhole size={12} />}
            </button>
          ))}
        </div>
        {me.available.map(
          (a, i) =>
            !a && (
              <small key={i}>
                {frames[i]} با {requirements[i]} باز می‌شود.{" "}
              </small>
            ),
        )}
      </div>
      <label>
        نام نمایشی
        <input
          dir="auto"
          name="name"
          required
          minLength={2}
          maxLength={30}
          defaultValue={me.name}
        />
      </label>
      <label>
        دربارهٔ من در گروه
        <input
          dir="auto"
          name="bio"
          maxLength={120}
          defaultValue={me.bio || ""}
          placeholder="مثلاً عاشق زبان و کوه‌نوردی‌ام"
        />
      </label>
      <label className="check">
        <input type="checkbox" name="visible" defaultChecked={!!me.visible} />
        نمایش امتیاز و نام من در رتبه‌بندی
      </label>
      <small>
        عکس، نام و معرفی تو کنار نوشته‌ها و پاسخ‌ها در گروه دیده می‌شود، حتی اگر
        رتبه‌ات را پنهان کنی. پنهان کردن رتبه، رقابت‌های دونفره را می‌بندد.
      </small>
      <button className="primary" disabled={reading || busy}>
        ذخیره تغییرات
      </button>
    </form>
  );
}
export function Visitor({ person: p, data, close }) {
  const posts = data.stories.filter((s) => s.author === p.id);
  const rank = data.board.find((m) => m.id === p.id);
  return (
    <Modal title="پروفایل گروه" close={close}>
      <div className="visitor">
        <Avatar m={p} size={80} />
        <h2>
          <bdi>{p.name}</bdi>
        </h2>
        <p dir="auto">{p.bio || "عضو " + data.club.title}</p>
        <div className="row">
          {rank && <b>{num(rank.xp)} امتیاز</b>}
          <b>{num(posts.length)} تجربه</b>
          <b>{num(posts.filter((s) => s.title).length)} منبع</b>
        </div>
      </div>
      {posts.slice(0, 3).map((s) => (
        <div key={s.id} className="record">
          <small>{date(s.day)}</small>
          <p dir="auto">{s.body}</p>
          {s.title && (
            <b>
              <bdi>{s.title}</bdi>
            </b>
          )}
        </div>
      ))}
    </Modal>
  );
}
export function Composer({ data, run, busy }) {
  const previous = data.stories.find(
    (s) => s.author === data.me.id && s.day === data.day,
  );
  const [mood, pick] = useState(previous?.mood || ""),
    [resource, expand] = useState(!!previous?.title);
  return (
    <form
      className="compose"
      onSubmit={(e) => {
        e.preventDefault();
        const form = Object.fromEntries(new FormData(e.target));
        run("story", { ...form, id: previous?.id, day: data.day, mood });
      }}
    >
      <small>
        این نوشته همراه نامت فقط برای اعضای گروه منتشر می‌شود. گزارش و یادداشت
        خصوصی‌ات جدا می‌ماند.
      </small>
      <div className="moods">
        {Object.entries(moods).map(([k, v]) => (
          <button
            key={k}
            type="button"
            aria-pressed={mood === k}
            onClick={() => pick(mood === k ? "" : k)}
          >
            {v} {k}
          </button>
        ))}
      </div>
      <label>
        امروز چه چیزی به یادگیری‌ات کمک کرد؟
        <textarea
          dir="auto"
          name="body"
          maxLength={600}
          defaultValue={previous?.body}
          rows={4}
          placeholder="یک نکته، یک تجربه یا یک سؤال از هم‌گروهی‌ها…"
        />
      </label>
      <button
        type="button"
        className="light"
        aria-expanded={resource}
        onClick={() => expand(!resource)}
      >
        <BookOpen size={18} />
        {resource ? "حذف منبع از نوشته" : "معرفی کتاب، ویدیو یا منبع دیگر"}
      </button>
      {resource && (
        <>
          <div className="sourceForm">
            <label>
              نوع منبع
              <select name="kind" defaultValue={previous?.kind || "کتاب"}>
                {kinds.map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </label>
            <label>
              نام منبع
              <input
                dir="auto"
                name="title"
                required
                defaultValue={previous?.title}
                maxLength={100}
              />
            </label>
          </div>
          <label>
            پیوند اختیاری
            <input
              name="url"
              type="url"
              dir="ltr"
              defaultValue={previous?.url}
              maxLength={600}
              placeholder="https://…"
            />
          </label>
          {previous?.title && (
            <small>
              با تغییر نام یا پیوند، ذخیره‌های قبلی این منبع برداشته می‌شود.
            </small>
          )}
        </>
      )}
      <button className="primary" disabled={busy}>
        <Send size={17} />
        {previous ? "به‌روزرسانی در گروه" : "انتشار در گروه"}
      </button>
    </form>
  );
}
function Resource({ s, run, busy }) {
  const k = kinds.indexOf(s.kind),
    Icon =
      [BookOpen, GraduationCap, NotebookPen, PlayCircle, Layers3, Headphones][
        k
      ] || BookOpen;
  return (
    <div className={"source src" + k}>
      <div className="cover">
        <Icon size={25} />
      </div>
      <div>
        <small>{s.kind}</small>
        <b>
          <bdi>{s.title}</bdi>
        </b>
        {s.url && (
          <a
            href={s.url}
            rel="noopener noreferrer nofollow ugc"
            target="_blank"
            dir="ltr"
          >
            {new URL(s.url).hostname} <ExternalLink size={13} />
          </a>
        )}
      </div>
      <button
        disabled={busy}
        aria-label={s.saved ? "حذف از ذخیره‌ها" : "ذخیره منبع"}
        aria-pressed={!!s.saved}
        onClick={() =>
          run("respond", { id: s.id, key: "saved", value: !s.saved })
        }
      >
        <Bookmark size={21} fill={s.saved ? "currentColor" : "none"} />
      </button>
    </div>
  );
}
function Post({ s, data, visit, run, busy, show }) {
  const mine = s.author === data.me.id;
  const [opened, toggle] = useState(false);
  const edit = mine && s.day === data.day;
  return (
    <article className="panel story">
      <div className="between">
        <By
          p={s.person}
          visit={visit}
          desc={s.day === data.day ? "امروز" : date(s.day)}
        />
        <div className="row">
          {edit && (
            <button aria-label="ویرایش تجربه" onClick={() => show("compose")}>
              <PencilLine size={17} />
            </button>
          )}
          {(mine || !!data.me.admin) && (
            <button
              disabled={busy}
              aria-label="حذف تجربه"
              onClick={() =>
                confirm("تجربه، منبع و پاسخ‌هایش از گروه حذف شوند؟") &&
                run("remove-story", { id: s.id })
              }
            >
              <Trash2 size={17} />
            </button>
          )}
        </div>
      </div>
      {s.mood && (
        <small className="feeling">
          {moods[s.mood]} {s.mood}
        </small>
      )}
      {s.body && <p dir="auto">{s.body}</p>}
      {s.title && <Resource {...{ s, run, busy }} />}
      <div className="socialBtns">
        <button
          disabled={busy || mine}
          aria-pressed={!!s.heart}
          onClick={() =>
            run("respond", { id: s.id, key: "heart", value: !s.heart })
          }
        >
          <Heart size={17} fill={s.heart ? "currentColor" : "none"} />{" "}
          {num(s.hearts)} دلگرمی
        </button>
        <button aria-expanded={opened} onClick={() => toggle(!opened)}>
          <MessageCircle size={17} />
          {num(s.replies.length)} پاسخ
        </button>
      </div>
      {opened && (
        <div className="discussion">
          {s.replies.map((r) => (
            <div className="reply" key={r.id}>
              <button
                aria-label={"پروفایل " + r.person.name}
                onClick={() => visit(r.person)}
              >
                <Avatar m={r.person} size={32} />
              </button>
              <div>
                <b>
                  <bdi>{r.person.name}</bdi>
                </b>
                <p dir="auto">{r.body}</p>
              </div>
              {(mine || r.author === data.me.id || !!data.me.admin) && (
                <button
                  aria-label="حذف پاسخ"
                  disabled={busy}
                  onClick={() =>
                    confirm("پاسخ حذف شود؟") &&
                    run("remove-reply", { id: s.id, reply: r.id })
                  }
                >
                  <Trash2 size={15} />
                </button>
              )}
            </div>
          ))}
          {data.day < data.club.start + data.club.days && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const f = e.target;
                if (
                  await run("reply", { id: s.id, body: f.elements.reply.value })
                )
                  f.reset();
              }}
            >
              <input
                dir="auto"
                name="reply"
                maxLength={240}
                required
                aria-label="پاسخ به تجربه"
                placeholder="یک پاسخ دلگرم‌کننده…"
              />
              <button
                aria-label="ارسال پاسخ"
                disabled={busy}
                className="primary"
              >
                <Send size={18} />
              </button>
            </form>
          )}
        </div>
      )}
    </article>
  );
}
export function Community({ data, run, busy, visit, show, library, go }) {
  const [filter, select] = useState("all"),
    [query, search] = useState(""),
    [size, limit] = useState(10);
  const mine = data.stories.find(
    (s) => s.author === data.me.id && s.day === data.day,
  );
  const list = data.stories.filter((s) =>
    library
      ? s.title &&
        (filter === "all" || s.saved) &&
        [s.title, s.kind, s.person.name]
          .join(" ")
          .toLowerCase()
          .includes(query.toLowerCase().trim())
      : filter === "all" || s.author === data.me.id,
  );
  return (
    <div className="stack">
      <section className={"panel socialHead " + (library ? "shelf" : "")}>
        <div className="row">
          <div className="socialStamp">
            {library ? <Library size={30} /> : <MessageCircle size={30} />}
          </div>
          <div>
            <h2>{library ? "کتابخانهٔ گروه" : "امروز چطور گذشت؟"}</h2>
            <p>
              {library
                ? "منابعی که هم‌گروهی‌ها استفاده کرده‌اند."
                : "هر روز یک تجربه، نکته یا سؤال با گروه در میان بگذار."}
            </p>
          </div>
        </div>
        {data.day < data.club.start + data.club.days && (
          <button className="primary" onClick={() => show("compose")}>
            <PenLine size={18} />
            {mine ? "ویرایش تجربهٔ امروز" : "نوشتن تجربه"}
          </button>
        )}
      </section>
      <div className="socialTools">
        <div className="switch">
          {["all", "mine"].map((k, i) => (
            <button
              key={k}
              className={filter === k ? "sel" : ""}
              onClick={() => {
                select(k);
                limit(10);
              }}
            >
              {i
                ? library
                  ? "ذخیره‌های من"
                  : "نوشته‌های من"
                : library
                  ? "همهٔ منابع"
                  : "همهٔ تجربه‌ها"}
            </button>
          ))}
        </div>
        {library ? (
          <input
            value={query}
            onChange={(e) => {
              search(e.target.value);
              limit(10);
            }}
            placeholder="نام منبع، نوع یا معرفی‌کننده"
            aria-label="جست‌وجوی منابع"
          />
        ) : (
          <button className="link" onClick={() => go("library")}>
            <Bookmark size={17} />
            منابع گروه
          </button>
        )}
      </div>
      {!list.length && (
        <section className="panel">
          <p>
            {filter === "mine" && library
              ? "برای نگه داشتن یک منبع، نشانک کنار نامش را بزن."
              : query
                ? "منبعی پیدا نشد."
                : "هنوز چیزی اینجا منتشر نشده است."}
          </p>
        </section>
      )}
      <div className={library ? "libraryGrid" : "feedGrid"}>
        {list.slice(0, size).map((s) =>
          library ? (
            <article className="panel libraryItem" key={s.id}>
              <By p={s.person} visit={visit} desc={date(s.day)} />
              <Resource {...{ s, busy, run }} />
              <p dir="auto">{s.body}</p>
            </article>
          ) : (
            <Post {...{ s, data, run, busy, visit, show }} key={s.id} />
          ),
        )}
      </div>
      {size < list.length && (
        <button className="light" onClick={() => limit(size + 10)}>
          نمایش بیشتر
        </button>
      )}
    </div>
  );
}
export function Review({ data, run, busy, show }) {
  const due = data.cards.filter((c) => c.due <= data.day);
  const card = due[0];
  const [revealed, reveal] = useState(null);
  const answer = card && card.id === revealed;
  return (
    <>
      <section className="panel studyDesk">
        <div className="between">
          <h2>
            <Layers3 size={19} /> {num(due.length)} کارت برای امروز
          </h2>
          <button className="light" onClick={() => show("newCard")}>
            <Plus size={17} />
            کارت جدید
          </button>
        </div>
        {card ? (
          <div className="flash">
            <small>اول از حافظه جواب بده</small>
            <h2>
              <bdi>{card.question}</bdi>
            </h2>
            {answer ? (
              <>
                <p dir="auto">{card.answer}</p>
                <div className="row">
                  <button
                    className="light"
                    disabled={busy}
                    onClick={() => run("review", { id: card.id, knew: false })}
                  >
                    سخت بود · فردا
                  </button>
                  <button
                    className="primary"
                    disabled={busy}
                    onClick={() => run("review", { id: card.id, knew: true })}
                  >
                    بلدم · {num([1, 3, 7, 14, 30, 30][card.stage])} روز دیگر
                  </button>
                </div>
              </>
            ) : (
              <button className="primary" onClick={() => reveal(card.id)}>
                دیدن پاسخ
              </button>
            )}
          </div>
        ) : (
          <div className="flash">
            <CheckCircle2 size={46} />
            <h2>
              {data.cards.length ? "مرور امروز تمام شد" : "اولین کارتت را بساز"}
            </h2>
            <p>
              {data.cards.length
                ? "نوبت بعدی در " + date(data.cards[0].due)
                : "از نکته‌ای که امروز خواندی یک سؤال بساز."}
            </p>
          </div>
        )}
      </section>
      <section className="panel">
        <h2>کارت‌های خصوصی من</h2>
        <p>
          هر پاسخ درست فاصلهٔ مرور را از ۱ به ۳، ۷، ۱۴ و بعد ۳۰ روز می‌رساند.
          کارت سخت فردا برمی‌گردد.
        </p>
        {data.cards.map((c) => (
          <div key={c.id} className="between record">
            <div>
              <b>
                <bdi>{c.question}</bdi>
              </b>
              <small>
                {c.due <= data.day ? "آمادهٔ مرور" : "مرور بعدی، " + date(c.due)}
              </small>
            </div>
            <button
              aria-label="حذف کارت"
              onClick={() =>
                confirm("کارت حذف شود؟") && run("remove-card", { id: c.id })
              }
            >
              <Trash2 size={17} />
            </button>
          </div>
        ))}
      </section>
    </>
  );
}
export function CardForm({ busy, run }) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        run("card", Object.fromEntries(new FormData(e.target)));
      }}
    >
      <label>
        سؤال
        <input
          dir="auto"
          name="question"
          required
          maxLength={150}
          placeholder="امروز چه چیزی یاد گرفتم؟"
        />
      </label>
      <label>
        پاسخ
        <textarea rows={4} dir="auto" name="answer" required maxLength={400} />
      </label>
      <small>این کارت فقط برای خودت است.</small>
      <button className="primary" disabled={busy}>
        ساخت کارت
      </button>
    </form>
  );
}
export function Daily({ data, show, go }) {
  const { me, day, teamCount, total, cards, stories } = data;
  const submitted = stories.some((s) => s.author === me.id && s.day === day);
  const reviewed = cards.filter((c) => c.reviewed === day).length,
    waiting = cards.filter((c) => c.due <= day).length;
  const teamGoal = Math.ceil(total * 0.7);
  const active = day < data.club.start + data.club.days;
  const rows = [
    [
      waiting
        ? num(waiting) + " کارت آمادهٔ مرور"
        : reviewed
          ? "مرور امروز کامل شد"
          : cards.length
            ? "کارت‌های مرور"
            : "ساخت اولین کارت",
      Layers3,
      () => go("review"),
      !waiting && reviewed > 0,
    ],
    [
      submitted || !active ? "دیدن تجربه‌های گروه" : "تجربهٔ امروزت را بنویس",
      MessageCircle,
      () => (submitted || !active ? go("community") : show("compose")),
      submitted,
    ],
    ["منابع هم‌گروهی‌ها", Library, () => go("library"), false],
  ];
  return (
    <>
      <section className="dailyShort">
        {rows.map(([t, I, click, done], i) => (
          <button key={i} onClick={click}>
            <span className={"taskIcon task" + i}>
              {done ? <CheckCircle2 /> : <I />}
            </span>
            <span>{t}</span>
            <ChevronLeft size={16} />
          </button>
        ))}
      </section>
      {active && (
        <div className="panel climbing">
          <div className="summit">
            <Mountain size={31} />
          </div>
          <div>
            <h2>
              {teamCount >= teamGoal
                ? "امروز با هم به قله رسیدید!"
                : "صعود گروهی امروز"}
            </h2>
            <p>
              برای فتح قله، دست‌کم {num(teamGoal)} نفر از {num(total)} عضو گروه
              هر کدام ۱۰ دقیقه بخوانند.
            </p>
          </div>
          <div className="teamMeter">
            <b>
              {num(teamCount)} نفر · هدف {num(teamGoal)} نفر
            </b>
            <progress max={teamGoal} value={Math.min(teamCount, teamGoal)} />
          </div>
        </div>
      )}
    </>
  );
}
