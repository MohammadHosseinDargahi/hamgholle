import React, { useState, useEffect } from "react";
import {
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  CalendarPlus,
  Plus,
  Trash2,
  Check,
  Pencil,
  Clock,
  Gift,
  Sparkles,
  Bell,
  Smartphone,
  X,
  ChartNoAxesColumn,
} from "lucide-react";
import { num, date, clean, duration, Modal, range } from "./common";
import { saturday } from "./rules";
import {
  analyze,
  calendarFile,
  studyMinute,
  clockAt,
  upcoming,
} from "./plan-rules";
import "./planner.css";
const names = [
  "شنبه",
  "یکشنبه",
  "دوشنبه",
  "سه‌شنبه",
  "چهارشنبه",
  "پنجشنبه",
  "جمعه",
];
const time = (n) =>
  [Math.floor(n / 60) % 24, n % 60]
    .map((v) => String(v).padStart(2, "0"))
    .join(":");
const digits = (n) => time(n).replace(/\d/g, (d) => num(d));
const parse = (s) => {
  const [h, m] = s.split(":").map(Number);
  return studyMinute(h * 60 + m);
};
const leads = [
  [-1, "خاموش"],
  [0, "هنگام شروع"],
  [5, "۵ دقیقه قبل"],
  [15, "۱۵ دقیقه قبل"],
  [30, "۳۰ دقیقه قبل"],
];
let installPrompt;
window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  installPrompt = event;
});
if ("serviceWorker" in navigator)
  navigator.serviceWorker.register("/sw.js").catch(() => {});
function Install() {
  const [help, setHelp] = useState(false);
  if (
    window.matchMedia("(display-mode: standalone)").matches ||
    navigator.standalone
  )
    return null;
  return (
    <div className="installPlan">
      <button
        className="link"
        onClick={async () => {
          if (installPrompt) {
            const p = installPrompt;
            installPrompt = null;
            await p.prompt();
          } else setHelp(!help);
        }}
      >
        <Smartphone size={18} />
        نصب روی گوشی
      </button>
      {help && (
        <p>
          در سافاری آیفون، «اشتراک‌گذاری» و سپس «افزودن به صفحهٔ اصلی» را بزن. در
          کروم اندروید از منوی سه‌نقطه «نصب برنامه» یا «افزودن به صفحهٔ اصلی» را
          انتخاب کن. برای همگام‌سازی به اینترنت نیاز داری.
        </p>
      )}
    </div>
  );
}
export function Reminder({ data, go }) {
  const [now, tick] = useState(Date.now);
  const [hidden, hide] = useState("");
  useEffect(() => {
    const refresh = () => tick(Date.now());
    const id = setInterval(refresh, 15000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  const due = upcoming(data.plans, now)[0];
  if (!due || hidden === due.id + "-" + due.start) return null;
  return (
    <div role="status" className="planNudge">
      <button onClick={() => go("planner")}>
        <Bell size={18} />
        <bdi>{due.title}</bdi>
        <bdi dir="ltr">{digits(due.start)}</bdi>
        <ChevronLeft size={16} />
      </button>
      <button
        aria-label="بستن یادآوری"
        onClick={() => hide(due.id + "-" + due.start)}
      >
        <X size={17} />
      </button>
    </div>
  );
}
export function PlannerLink({ data, go }) {
  const pending = data.plans.filter((p) => p.day === data.day && !p.rating);
  return (
    <button className="planShortcut" onClick={() => go("planner")}>
      <CalendarDays size={22} />
      <b>برنامهٔ من</b>
      <span>
        {pending.length
          ? num(pending.length) + " جلسهٔ امروز باقی مانده"
          : "برنامه‌ریزی و مربی شخصی"}
      </span>
      <ChevronLeft size={18} />
    </button>
  );
}
function exportCalendar(p) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([calendarFile(p)], { type: "text/calendar;charset=utf-8" }),
  );
  a.download = "study-" + p.id + ".ics";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
function EditPlan({ dialog, save, busy, end }) {
  const { p, mode } = dialog;
  const finish = mode === "finish";
  if (mode === "delete")
    return (
      <div className="help">
        <p>
          جلسهٔ «<bdi>{p.title}</bdi>» و ارزیابی آن حذف می‌شوند. گزارش روزانه
          تغییری نمی‌کند.
        </p>
        <button
          disabled={busy}
          className="primary"
          onClick={() => save({ id: p.id, action: mode })}
        >
          تأیید حذف
        </button>
      </div>
    );
  return (
    <form
      className="planForm"
      onSubmit={(e) => {
        e.preventDefault();
        const b = Object.fromEntries(new FormData(e.currentTarget));
        save(
          finish
            ? {
                id: p.id,
                action: mode,
                actual: parse(b.actual),
                rating: Number(b.rating),
              }
            : {
                id: p.id,
                action: mode,
                day: p.day,
                start: parse(b.start),
                length: clean(b.length),
                title: b.title,
                lead: Number(b.lead),
                repeat: !!b.repeat,
              },
        );
      }}
    >
      {finish ? (
        <>
          <h3>
            <bdi>{p.title}</bdi>
          </h3>
          <label>
            ساعت واقعی شروع به وقت تهران
            <input
              name="actual"
              type="time"
              dir="ltr"
              required
              defaultValue={time(p.actual ?? Math.min(clockAt(), p.start))}
            />
          </label>
          <fieldset>
            <legend>تمرکزت چطور بود؟</legend>
            <div className="ratingPick">
              {[1, 2, 3, 4, 5].map((n) => (
                <label key={n}>
                  <input
                    type="radio"
                    name="rating"
                    required
                    defaultChecked={p.rating === n}
                    value={n}
                  />
                  <span>{num(n)}</span>
                </label>
              ))}
            </div>
            <div className="between">
              <small>خیلی کم</small>
              <small>عالی</small>
            </div>
          </fieldset>
          <p>
            ارزیابی فقط برای خودت است. زمان مطالعه را جداگانه در گزارش روزانه
            ثبت کن.
          </p>
        </>
      ) : (
        <>
          <label>
            موضوع جلسه
            <input
              autoFocus
              name="title"
              dir="auto"
              maxLength={60}
              minLength={2}
              required
              defaultValue={p.title}
              placeholder="مثلاً تمرین مکالمه"
            />
          </label>
          <div className="planFields">
            <label>
              شروع به وقت تهران
              <input
                type="time"
                required
                name="start"
                dir="ltr"
                defaultValue={time(p.start)}
              />
            </label>
            <label>
              مدت به دقیقه
              <input
                required
                name="length"
                inputMode="numeric"
                defaultValue={num(p.length)}
              />
            </label>
          </div>
          <label>
            یادآوری در برنامه
            <select name="lead" defaultValue={p.lead}>
              {leads.map(([n, label]) => (
                <option key={n} value={n}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          {mode === "add" && p.day < end && (
            <label className="check">
              <input name="repeat" type="checkbox" />
              از این روز، {num(Math.min(7, end - p.day + 1))} روز پشت سر هم
              تکرار شود
            </label>
          )}
          <small>
            ساعت‌های ۰۰ تا ۰۳ متعلق به بامداد بعد از {date(p.day)} هستند.
            یادآوری هنگام باز بودن برنامه فعال است.
          </small>
        </>
      )}
      <button className="primary" disabled={busy}>
        {finish ? "ثبت ارزیابی" : "ذخیرهٔ جلسه"}
      </button>
    </form>
  );
}
function Coach({ data, add }) {
  const { bins, best, ready, active, elapsed, remaining, hits, rest } =
    analyze(data);
  const ended = data.day >= data.club.start + data.club.days;
  const previous = data.plans.filter(
    (p) => p.day >= data.day - 7 && p.day < data.day,
  );
  const pending = previous.filter((p) => !p.rating).length;
  const fewer = previous.length >= 3 && pending > previous.length / 2;
  const minutes = Math.min(remaining, active < 3 || fewer ? 10 : 25);
  return (
    <section className="panel coachBox">
      <div className="coachHead">
        <img src="/fandogh.svg" alt="" />
        <h2>مربی شخصی</h2>
        <Sparkles size={19} />
      </div>
      <p>
        {elapsed
          ? "در " +
            num(elapsed) +
            " روز گذشته، " +
            num(active) +
            " روز حداقل ۱۰ دقیقه مطالعه کردی و " +
            num(hits) +
            " بار به هدفت رسیدی."
          : "با اولین گزارش، روندت را دنبال می‌کنیم."}
      </p>
      {fewer && (
        <p>
          برای {num(pending)} جلسه از {num(previous.length)} جلسهٔ هفت روز گذشته
          ارزیابی ثبت نکردی. اگر برنامه سنگین بود، جلسه‌های کوتاه‌تر را امتحان
          کن.
        </p>
      )}
      {!ended && (
        <strong>
          {rest
            ? "روز استراحتت را حفظ کن."
            : remaining === 0
              ? "هدف امروز کامل شد. وقت استراحت است."
              : remaining < 5
                ? "فقط " + num(remaining) + " دقیقه تا هدف امروز مانده."
                : active < 3
                  ? "برای شروع، یک جلسهٔ کوتاه " +
                    num(minutes) +
                    " دقیقه‌ای بچین."
                  : "برای ادامهٔ امروز یک جلسهٔ " +
                    num(minutes) +
                    " دقیقه‌ای پیشنهاد می‌کنم."}
        </strong>
      )}
      {!ended && !rest && minutes >= 5 && (
        <button className="light" onClick={() => add(minutes, true)}>
          <Plus size={17} />
          برنامه‌ریزی برای امروز
        </button>
      )}
      <div className="planRule" />
      <h3>تمرکز در ساعت‌های مختلف</h3>
      <small>میانگین ارزیابی از ۵ · ۲۸ روز اخیر</small>
      {bins.map((b, i) => (
        <div key={b.label} className="focusBin">
          <span>{b.label}</span>
          <progress value={b.avg} max={5} aria-label={b.label} />
          <b>{b.count ? num(b.avg) : "—"}</b>
          <small>{num(b.count)} جلسه</small>
        </div>
      ))}
      <p className="coachNote">
        {best
          ? "در جلسه‌هایی که ارزیابی کردی، میانگین تمرکزت در " +
            best.label +
            " بیشتر بوده. یک موضوع دشوار را در همین بازه امتحان کن."
          : ready
            ? "میانگین بالاترین بازه‌ها برابر است."
            : "برای مقایسه، در دو بازهٔ زمانی هرکدام حداقل ۳ جلسه را ارزیابی کن."}
      </p>
      <small>
        صبح ۳ تا ۱۲، بعدازظهر ۱۲ تا ۱۷، عصر ۱۷ تا ۲۱ و شب ۲۱ تا ۳ به وقت تهران
      </small>
    </section>
  );
}
function Chest({ data, run, busy, enter }) {
  const { available, claimed, closed, balance } = data.play;
  const [won, set] = useState(false);
  return (
    <section className="panel planGift">
      <div className="row">
        <img src="/chest.svg" alt="" />
        <div>
          <h2>صندوق تلاش</h2>
          <small>{num(balance)} سکه در کیف</small>
        </div>
      </div>
      <strong aria-live="polite">
        {won
          ? "۱۵ سکه به کیفت اضافه شد!"
          : available
            ? num(available) + " صندوق آمادهٔ باز شدن"
            : num(5 - (closed % 5)) + " روز تا صندوق بعدی"}
      </strong>
      <p>
        هر ۵ روز با حداقل ۱۰ دقیقه مطالعه، ۱۵ سکه می‌گیری. امروز پس از ساعت ۳
        بامداد حساب می‌شود.
      </p>
      {available > 0 && (
        <button
          className="primary"
          disabled={busy}
          onClick={async () => {
            if (await run("claim", { milestone: claimed + 1 })) set(true);
          }}
        >
          <Gift size={18} />
          باز کردن صندوق
        </button>
      )}
      <button className="link" onClick={() => enter("shop")}>
        رفتن به فروشگاه <ChevronLeft size={16} />
      </button>
    </section>
  );
}
export function Planner({ data, run, busy, enter, open, error, clear }) {
  const { plans, day, club, me } = data;
  const end = club.start + club.days - 1,
    today = Math.min(day, end);
  const [selected, setDay] = useState(today),
    [dialog, setDialog] = useState(null);
  const first = saturday(selected);
  const list = plans.filter((p) => p.day === selected);
  const count = list.filter((p) => p.rating).length;
  function change(mode, p) {
    clear();
    setDialog({ mode, p });
  }
  function add(length, coach = false) {
    const d = coach ? today : selected;
    setDay(d);
    let start = d === day ? Math.max(480, Math.ceil(clockAt() / 5) * 5) : 540;
    const dayPlans = plans.filter((p) => p.day === d);
    for (const p of dayPlans)
      if (p.start < start + length && p.start + p.length > start)
        start = p.start + p.length;
    if (start + length > 1620) start = 480;
    change("add", {
      day: d,
      length,
      start,
      title: coach ? "مطالعهٔ متمرکز" : "",
      lead: -1,
    });
  }
  async function save(b) {
    if (await run("plan", b)) setDialog(null);
  }
  return (
    <>
      <div className="panel planWeek">
        <div className="between">
          <button
            className="icon"
            aria-label="هفتهٔ قبل"
            disabled={first <= me.joined}
            onClick={() => setDay(Math.max(me.joined, selected - 7))}
          >
            <ChevronRight />
          </button>
          <button className="planToday" onClick={() => setDay(today)}>
            {date(first)} تا {date(first + 6)}
            <small>{day <= end ? "بازگشت به امروز" : "پایان دوره"}</small>
          </button>
          <button
            className="icon"
            aria-label="هفتهٔ بعد"
            disabled={first + 7 > end}
            onClick={() => setDay(Math.min(end, selected + 7))}
          >
            <ChevronLeft />
          </button>
        </div>
        <div className="weekChoice">
          {names.map((name, i) => {
            const d = first + i,
              n = plans.filter((p) => p.day === d).length;
            return (
              <button
                disabled={d < me.joined || d > end}
                key={d}
                aria-pressed={d === selected}
                aria-label={name + " " + date(d) + "، " + num(n) + " جلسه"}
                onClick={() => setDay(d)}
              >
                <span>{name}</span>
                <em>{name[0]}</em>
                <b>{date(d, { day: "numeric" })}</b>
                <i className={n ? "hasStudy" : ""} />
              </button>
            );
          })}
        </div>
      </div>
      <div className="planLayout">
        <div className="planColumn">
          <section className="panel planDay">
            <div className="between">
              <h2>
                {selected === day
                  ? "برنامهٔ امروز"
                  : date(selected, { weekday: "long" }) + " " + date(selected)}
              </h2>
              {selected >= day && (
                <button className="primary" onClick={() => add(25)}>
                  <Plus size={17} />
                  جلسهٔ جدید
                </button>
              )}
            </div>
            <p>
              {num(count)} از {num(list.length)} جلسه انجام شده ·{" "}
              {duration(list.reduce((n, p) => n + p.length, 0))} برنامه‌ریزی شده
            </p>
            {!list.length && (
              <div className="noPlan">
                <CalendarDays />
                <p>برای این روز جلسه‌ای ثبت نشده است.</p>
              </div>
            )}
            {list.map((p) => (
              <div
                className={"sessionLine" + (p.rating ? " sessionDone" : "")}
                key={p.id}
              >
                <div className="between">
                  <bdi className="sessionTime" dir="ltr">
                    {digits(p.start)} – {digits(p.start + p.length)}
                  </bdi>
                  <small>
                    {num(p.length)} دقیقه{" "}
                    {p.start >= 1440 ? "· بامداد بعد" : ""}
                  </small>
                </div>
                <h3>
                  <bdi>{p.title}</bdi>
                </h3>
                {p.rating ? (
                  <small>
                    ✓ انجام شد · شروع واقعی{" "}
                    <bdi dir="ltr">{digits(p.actual)}</bdi> · تمرکز{" "}
                    {num(p.rating)} از ۵
                  </small>
                ) : (
                  p.lead >= 0 && (
                    <small>
                      یادآوری {leads.find((x) => x[0] === p.lead)[1]}
                    </small>
                  )
                )}
                <div className="sessionButtons">
                  {p.day === day && (
                    <button
                      className="light"
                      onClick={() => change("finish", p)}
                    >
                      <Check size={16} />
                      {p.rating ? "ویرایش ارزیابی" : "انجام شد"}
                    </button>
                  )}
                  {p.day >= day && !p.rating && (
                    <>
                      <button
                        aria-label="ویرایش جلسه"
                        className="icon"
                        onClick={() => change("edit", p)}
                      >
                        <Pencil size={16} />
                      </button>
                      <button
                        className="icon"
                        aria-label="ذخیره در تقویم"
                        onClick={() => exportCalendar(p)}
                      >
                        <CalendarPlus size={17} />
                      </button>
                    </>
                  )}
                  <button
                    className="icon"
                    aria-label="حذف جلسه"
                    onClick={() => change("delete", p)}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))}
            {selected === day && (
              <button className="link" onClick={() => open(day)}>
                ثبت مجموع مطالعه در گزارش امروز <ChevronLeft size={16} />
              </button>
            )}
            <p>
              برای دریافت هشدار خارج از برنامه، با دکمهٔ تقویم کنار جلسه، فایل را
              در تقویم گوشی وارد کن. فایل شامل عنوان شخصی جلسه نیست.
            </p>
          </section>
          <Install />
        </div>
        <div className="planColumn">
          <Coach {...{ data, add }} />
          <Chest {...{ data, run, busy, enter }} />
        </div>
      </div>
      {dialog && (
        <Modal
          title={
            {
              add: "جلسهٔ جدید",
              edit: "ویرایش جلسه",
              finish: "ارزیابی جلسه",
              delete: "حذف جلسه",
            }[dialog.mode]
          }
          close={() => {
            clear();
            setDialog(null);
          }}
        >
          <EditPlan {...{ dialog, save, busy, end }} />
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
        </Modal>
      )}
    </>
  );
}
export function AdminStats({ data }) {
  const [mode, set] = useState("studied");
  const rows = data.trends.slice(-7);
  const recent = rows.at(-1);
  const prior = data.trends.slice(-14, -7);
  const pct = (list) =>
    Math.round(
      (100 * list.reduce((s, x) => s + x[mode], 0)) /
        Math.max(
          1,
          list.reduce((s, x) => s + x.total, 0),
        ),
    );
  const delta = pct(rows) - pct(prior);
  return (
    <section className="panel adminSummary">
      <h2>
        <ChartNoAxesColumn size={20} /> روند مشارکت گروه
      </h2>
      <div className="summaryTiles">
        {[
          [recent.total, "عضو فعال"],
          [recent.studied, "نفر با مطالعه"],
          [recent.goals, "نفر با هدف کامل"],
        ].map(([n, label]) => (
          <div key={label}>
            <b>{num(n)}</b>
            {label}
          </div>
        ))}
      </div>
      <div className="between">
        <small>تا {date(recent.day)} · تعداد نفرات</small>
        <select
          aria-label="شاخص مشارکت"
          value={mode}
          onChange={(e) => set(e.target.value)}
        >
          <option value="studied">مطالعه</option>
          <option value="goals">هدف کامل</option>
        </select>
      </div>
      <div className="weekBars">
        {rows.map((r) => (
          <div key={r.day}>
            <b>{num(r[mode])}</b>
            <i
              style={{
                height:
                  Math.round((100 * r[mode]) / Math.max(r.total, 1)) + "px",
              }}
            />
            <span>{date(r.day, { day: "numeric", month: "numeric" })}</span>
          </div>
        ))}
      </div>
      {prior.length === 7 && (
        <strong>
          میانگین مشارکت در {mode === "studied" ? "مطالعه" : "تکمیل هدف"}{" "}
          {num(pct(rows))}٪ ·{" "}
          {delta === 0
            ? "مثل هفت روز قبل"
            : num(Math.abs(delta)) +
              " واحد درصد " +
              (delta > 0 ? "بیشتر" : "کمتر") +
              " از هفت روز قبل"}
        </strong>
      )}
      <small>
        ارتفاع ستون‌ها سهم افراد از اعضای فعال واجد شرایط آن روز را نشان می‌دهد.
        برنامه و ارزیابی تمرکز اعضا خصوصی است.
      </small>
    </section>
  );
}
