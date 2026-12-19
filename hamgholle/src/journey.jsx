import React, { useState } from "react";
import {
  Check,
  Map as MapIcon,
  UsersRound,
  Gem,
  CalendarDays,
  Flame,
  Orbit,
  Sparkles,
  Download,
  Flag,
  Tent,
  ChevronLeft,
  ChevronRight,
  Timer,
  Trash2,
} from "lucide-react";
import { num, date, Avatar, duration } from "./common";
import { History, Badges } from "./panels";
import { stops, weekly, trailDays, gems } from "./journey.js";
import "./journey.css";

const tabs = [
  [MapIcon, "نقشهٔ صعود"],
  [UsersRound, "تیم‌ها"],
  [Gem, "نشان‌ها"],
  [CalendarDays, "گزارش هفته"],
];
export function Journey(props) {
  const [tab, set] = useState(props.initial ?? 0);
  return (
    <>
      <div className="journeyTabs" role="group" aria-label="مسیر چالش">
        {tabs.map(([Icon, title], i) => (
          <button key={title} aria-pressed={i === tab} onClick={() => set(i)}>
            <Icon size={18} />
            {title}
          </button>
        ))}
      </div>
      {tab === 0 ? (
        <>
          <Alpine {...props} />
          <History data={props.data} trail open={props.open} />
        </>
      ) : tab === 1 ? (
        <Teams {...props} />
      ) : tab === 2 ? (
        <>
          <Rare data={props.data} />
          <Badges stats={props.data.stats} />
        </>
      ) : (
        <Week data={props.data} />
      )}
    </>
  );
}
function Alpine({ data, open, show }) {
  const { club, me, day, play, reports } = data;
  const days = play.days,
    limit = trailDays(club.start + club.days - me.joined),
    peak = limit.at(-1);
  const current = limit.findLastIndex((n) => days >= n);
  const [pick, select] = useState(null);
  const sel = pick ?? Math.min(current + 1, 5),
    done = days >= limit[sel],
    ended = day >= club.start + club.days;
  const today = reports.find((r) => r.day === day);
  return (
    <section className="panel alpine">
      <div className="between journeyTitle">
        <h2>
          <Tent size={21} /> سفر به قلهٔ سپید
        </h2>
        <span>{num(days)} روز مطالعه</span>
      </div>
      <div className="routeLayout">
        <div className="mountainView">
          <img
            src="/alpine.svg"
            alt="مسیر کوهستانی از پای کوه در سمت راست تا قله در سمت چپ"
          />
          {stops.map(([name, x, y], i) => (
            <button
              className={"tripStop " + (i <= current ? "tripDone" : "")}
              key={name}
              style={{ left: x + "%", top: y + "%" }}
              aria-label={name}
              aria-pressed={sel === i}
              onClick={() => select(i)}
            >
              <span>{i <= current ? <Check size={20} /> : num(i + 1)}</span>
            </button>
          ))}
        </div>
        <div className="tripInfo" aria-live="polite">
          <div className="between">
            <strong>
              {done
                ? "رسیدی!"
                : sel === current + 1
                  ? "ایستگاه بعدی"
                  : "در پیش"}
            </strong>
            <small>ایستگاه {num(sel + 1)} از ۶</small>
          </div>
          <h2>{stops[sel][0]}</h2>
          <div className="between">
            <b>
              {done
                ? "این مرحله کامل شد"
                : num(limit[sel] - days) + " روز دیگر"}
            </b>
            <small>
              {num(Math.min(days, limit[sel]))} از {num(limit[sel])} روز
            </small>
          </div>
          <progress
            aria-label="پیشرفت تا ایستگاه"
            value={limit[sel] ? Math.min(days, limit[sel]) : 1}
            max={limit[sel] || 1}
          />
          <p>
            هر روز با حداقل ۱۰ دقیقه مطالعه یک قدم جلو می‌روی. برای رسیدن به قله{" "}
            {num(peak)} روز مطالعه کافی است.
          </p>
          {!ended && (
            <button
              className="primary"
              onClick={() => (today?.minutes >= 10 ? show("timer") : open(day))}
            >
              {today?.minutes >= 10 ? (
                <>
                  <Timer size={18} />
                  شروع تمرکز
                </>
              ) : (
                <>
                  <Flag size={18} />
                  ثبت مطالعهٔ امروز
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
function Teams({ data, run, busy }) {
  const { circles, me, club, day } = data;
  const mine = circles.find((t) => t.roster),
    ended = day >= club.start + club.days;
  const [confirm, set] = useState(null);
  async function submit(b) {
    if (await run("circle", b)) set(null);
  }
  function action(t) {
    const own = !!t.roster;
    const ask = confirm?.id === t.id;
    return (
      <div className="teamAction">
        {ask ? (
          <>
            <p>
              {confirm.action === "remove"
                ? "تیم برای همه حذف می‌شود."
                : t.count === 1
                  ? "با خروج آخرین عضو، تیم حذف می‌شود."
                  : "با خروج، سهم تو از مجموع تیم کم می‌شود."}
            </p>
            <button
              disabled={busy}
              className="light"
              onClick={() => submit(confirm)}
            >
              {confirm.action === "remove" ? "تأیید حذف" : "تأیید خروج"}
            </button>
            <button onClick={() => set(null)}>انصراف</button>
          </>
        ) : (
          <>
            {own ? (
              <button
                className="light"
                onClick={() => set({ id: t.id, action: "leave" })}
              >
                خروج از تیم
              </button>
            ) : (
              !mine &&
              !ended && (
                <button
                  className="light"
                  disabled={busy || t.count >= 6}
                  onClick={() => submit({ action: "join", id: t.id })}
                >
                  {t.count >= 6 ? "تکمیل ظرفیت" : "پیوستن به تیم"}
                </button>
              )
            )}
            {!!me.admin && (
              <button
                className="icon"
                aria-label={"حذف تیم " + t.title}
                onClick={() => set({ id: t.id, action: "remove" })}
              >
                <Trash2 size={17} />
              </button>
            )}
          </>
        )}
      </div>
    );
  }
  return (
    <>
      {mine && (
        <section className="panel myTeam">
          <div className="between">
            <h2>
              <UsersRound size={21} />
              <bdi>{mine.title}</bdi>
            </h2>
            <small>{num(mine.count)} عضو از ۶ نفر</small>
          </div>
          <div className="hikers">
            {mine.roster.map((m) => (
              <span key={m.id}>
                <Avatar m={m} size={32} />
                <bdi>{m.name}</bdi>
              </span>
            ))}
          </div>
          <strong>
            {num(mine.steps)} قدم از {num(mine.target)} قدم این هفته{" "}
            {mine.steps >= mine.target ? "· هدف کامل شد!" : ""}
          </strong>
          <progress
            max={mine.target}
            value={Math.min(mine.steps, mine.target)}
            aria-label="قدم‌های تیم"
          />
          {action(mine)}
        </section>
      )}
      <section className="panel teamIntro">
        <h2>{mine ? "قانون قدم‌های تیم" : "تیم مطالعاتی"}</h2>
        <p>
          هر نفر از روز پیوستن با ۱۰ دقیقه مطالعه در روز یک قدم می‌سازد. هر شنبه
          شمارش از نو شروع می‌شود. فقط هم‌تیمی‌ها نام اعضا و مجموع قدم‌ها را
          می‌بینند. نام تیم برای همهٔ اعضای چالش دیده می‌شود.
        </p>
        {!mine && !ended && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              submit({
                action: "create",
                title: f.get("title"),
                target: Number(f.get("target")),
              });
            }}
          >
            <label>
              نام تیم
              <input
                name="title"
                dir="auto"
                required
                minLength={2}
                maxLength={32}
                placeholder="مثلاً باشگاه کتاب"
              />
            </label>
            <label>
              هدف هفتگی
              <select name="target" defaultValue="12">
                {[3, 6, 12, 18, 24].map((n) => (
                  <option key={n} value={n}>
                    {num(n)} قدم
                  </option>
                ))}
              </select>
            </label>
            <button className="primary" disabled={busy}>
              ساخت تیم و عضویت
            </button>
          </form>
        )}
      </section>
      <div className="otherTeams">
        {circles
          .filter((t) => !t.roster)
          .map((t) => (
            <section className="panel" key={t.id}>
              <h2>
                <bdi>{t.title}</bdi>
              </h2>
              <p>
                {num(t.count)} از ۶ نفر · هدف هفتگی {num(t.target)} قدم
              </p>
              {action(t)}
            </section>
          ))}
      </div>
    </>
  );
}
const rareItems = [
  [Sparkles, "پنج‌ستاره", 5, "روز با هدف کامل در یک هفته"],
  [Flame, "شعلهٔ آبی", 7, "روز پیاپی، هر روز حداقل ۱۰ دقیقه"],
  [Orbit, "مدار حافظه", 10, "کارت متفاوت مرورشده"],
];
function Rare({ data }) {
  const scores = gems(data);
  return (
    <>
      <div className="between journeyTitle">
        <h2>
          <Gem size={19} /> نشان‌های کمیاب
        </h2>
        <small>
          {num(rareItems.filter((item, i) => scores[i] >= item[2]).length)} از ۳
          نشان
        </small>
      </div>
      <div className="otherTeams gems">
        {rareItems.map(([Icon, title, max, unit], i) => {
          const n = Math.min(max, scores[i]);
          return (
            <section className={"panel tripMedal tripMedal" + i} key={title}>
              <span>
                <Icon size={34} />
              </span>
              <h2>{title}</h2>
              <p>
                {num(max)} {unit}
              </p>
              <progress value={n} max={max} aria-label={title} />
              <b>{n === max ? "✦ دریافت شد" : num(n) + " از " + num(max)}</b>
            </section>
          );
        })}
      </div>
      <h2>نشان‌های چالش</h2>
    </>
  );
}
const names = [
  "شنبه",
  "یکشنبه",
  "دوشنبه",
  "سه‌شنبه",
  "چهارشنبه",
  "پنجشنبه",
  "جمعه",
];
const dates = (start) => date(start) + " تا " + date(start + 6);
async function downloadWeek(w) {
  await document.fonts.ready;
  const cv = document.createElement("canvas");
  cv.width = 1080;
  cv.height = 1080;
  const ctx = cv.getContext("2d");
  const rect = (x, y, width, height, r, color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, r);
    ctx.fill();
  };
  const text = (str, x, y, size, color = "#182542", align = "right") => {
    ctx.direction = "rtl";
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.font = "bold " + size + 'px "Vazirmatn Variable",Tahoma,sans-serif';
    ctx.fillText(str, x, y);
  };
  rect(0, 0, 1080, 1080, 0, "#eff4ff");
  rect(0, 0, 1080, 316, 0, "#3048ce");
  text("هم‌قله   /   هفتهٔ من", 1000, 100, 42, "#fff");
  text(dates(w.start), 76, 100, 32, "#d8eaff", "left");
  text(duration(w.minutes) + " مطالعه", 1000, 236, 65, "#fff");
  rect(52, 366, 976, 564, 42, "#fff");
  text(
    num(w.active) + " روز مطالعه  ·  " + num(w.hits) + " روز با هدف کامل",
    968,
    450,
    37,
  );
  w.values.forEach((v, i) => {
    const x = 920 - i * 126,
      h = v ? Math.max(6, (244 * v) / Math.max(...w.values)) : 0;
    if (h)
      rect(x - 35, 800 - h, 70, h, 16, w.best === i ? "#079675" : "#546ced");
    text(v == null ? "—" : num(v), x, 777 - h, 29, "#283967", "center");
    text(names[i], x, 868, 25, "#435579", "center");
  });
  text("زمان روزانه به دقیقه", 1000, 1010, 30, "#425483");
  const a = document.createElement("a");
  a.download = "hamgholle-" + w.start + ".png";
  a.href = cv.toDataURL("image/png");
  a.click();
}
function Week({ data }) {
  const [index, set] = useState(0);
  const w = weekly(data, index);
  return (
    <section className="panel recap">
      <div className="between weekNav">
        <button
          aria-label="هفتهٔ بعد"
          disabled={!w.index}
          className="icon"
          onClick={() => set(w.index - 1)}
        >
          <ChevronRight />
        </button>
        <h2>{dates(w.start)}</h2>
        <button
          aria-label="هفتهٔ قبل"
          disabled={w.index === w.max}
          className="icon"
          onClick={() => set(w.index + 1)}
        >
          <ChevronLeft />
        </button>
      </div>
      <div className="weekTop">
        <h2>{duration(w.minutes)} مطالعه</h2>
        <span>
          {num(w.active)} روز مطالعه · {num(w.hits)} روز با هدف کامل
        </span>
      </div>
      <div className="weekBars">
        {w.values.map((v, i) => (
          <div key={i} className={i === w.best ? "peakDay" : ""}>
            <b>{v === null ? "—" : num(v)}</b>
            <i
              style={{
                height:
                  (v ? Math.max(4, (145 * v) / Math.max(...w.values)) : 0) +
                  "px",
              }}
            />
            <span className="dayLong">{names[i]}</span>
            <span className="dayShort" aria-label={names[i]}>
              {names[i][0]}
            </span>
          </div>
        ))}
      </div>
      <p>زمان مطالعه به دقیقه · خط تیره برای روزهای خارج از بازه است.</p>
      {w.best !== null && (
        <strong>
          بیشترین مطالعه در {names[w.best]} با {duration(w.values[w.best])}
        </strong>
      )}
      <div className="weekSave">
        <button className="primary" onClick={() => downloadWeek(w)}>
          <Download size={18} />
          ذخیرهٔ تصویر هفته
        </button>
        <small>بدون نام، عکس یا یادداشت شخصی</small>
      </div>
    </section>
  );
}
