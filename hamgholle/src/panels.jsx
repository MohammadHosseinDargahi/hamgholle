import { Estimate } from "./experience";
import { Password } from "./access";
import React, { useState } from "react";
import {
  Copy,
  Check,
  Shield,
  Plus,
  Download,
  Flame,
  Mountain,
  BookOpen,
  Flag,
  Trophy,
  Target,
  ChevronLeft,
} from "lucide-react";
import { num, clean, date, range, duration, Avatar, Brand } from "./common";
export function Auth({ run, error, busy, preview, back, initial, clear }) {
  const [mode, setMode] = useState(initial || "login");
  const reset = mode === "recover",
    reg = mode === "join" || mode === "admin",
    admin = mode === "admin";
  return (
    <div className="auth">
      <section className="panel">
        <Brand />
        <h1>
          {reset
            ? "بازیابی حساب"
            : admin
              ? "ساخت گروه جدید"
              : reg
                ? "عضویت در چالش"
                : "ورود به هم‌قله"}
        </h1>
        <p className="authIntro">
          {reset
            ? "کد یک‌بارمصرفی را که از بخش امنیت حساب ذخیره کردی وارد کن. با تغییر رمز، نشست‌های قبلی بسته می‌شوند."
            : reg
              ? "نام نمایشی برای هم‌گروهی‌هاست. برای ورود از نام کاربری انگلیسی استفاده کن."
              : "برای دیدن برنامه و گزارش‌هایت وارد حساب شو."}
        </p>
        <form
          key={mode}
          onSubmit={(e) => {
            e.preventDefault();
            const b = Object.fromEntries(new FormData(e.target));
            run(reset ? "recover" : reg ? "register" : "login", {
              ...b,
              create: admin,
              goal: clean(b.goal),
              days: clean(b.days),
            });
          }}
        >
          {reg && (
            <>
              {admin && preview ? (
                <p className="hint">
                  این گروه برای تمرین در پیش‌نمایش خصوصی است. اطلاعات واقعی وارد
                  نکن.
                </p>
              ) : (
                <label>
                  {admin ? "کد ساخت گروه" : "کد دعوت یک‌بارمصرف"}
                  <input
                    name="code"
                    required
                    dir="ltr"
                    defaultValue={
                      location.hash.startsWith("#join=")
                        ? location.hash.slice(6)
                        : ""
                    }
                  />
                </label>
              )}
              {admin && (
                <div className="two">
                  <label>
                    نام چالش
                    <input
                      dir="auto"
                      name="title"
                      defaultValue="چالش مطالعه"
                      maxLength={38}
                      required
                    />
                  </label>
                  <label>
                    تعداد روز
                    <input
                      name="days"
                      inputMode="numeric"
                      defaultValue="۴۰"
                      required
                    />
                  </label>
                </div>
              )}
              <div className="two">
                <label>
                  نام نمایشی
                  <input
                    dir="auto"
                    name="name"
                    required
                    maxLength={30}
                    minLength={2}
                  />
                </label>
                <label>
                  هدف روزانه (دقیقه)
                  <input
                    name="goal"
                    required
                    inputMode="numeric"
                    defaultValue="۶۰"
                  />
                </label>
              </div>
            </>
          )}
          <label>
            نام کاربری
            <input
              name="login"
              autoComplete="username"
              required
              dir="ltr"
              minLength="3"
              maxLength="32"
              placeholder="sara_24"
            />
          </label>
          {reset && (
            <label>
              کد بازیابی یک‌بارمصرف
              <input
                type="password"
                name="recovery"
                autoComplete="off"
                required
                dir="ltr"
                maxLength={56}
              />
            </label>
          )}
          <Password
            key={mode}
            fresh={reg || reset}
            label={reset ? "رمز جدید" : "رمز عبور"}
          />
          {reg && (
            <>
              <label className="check">
                <input type="checkbox" defaultChecked name="visible" />
                نام، امتیاز و زنجیره‌ام در گروه دیده شود
              </label>
              <small>
                هدف روزانه در طول چالش ثابت می‌ماند.{" "}
                {admin && "چالش از امروز شروع می‌شود."}
              </small>
            </>
          )}
          {error && (
            <span className="error" role="alert">
              {error}
            </span>
          )}
          <button disabled={busy} className="primary">
            {reset
              ? "ثبت رمز جدید و ورود"
              : admin
                ? "ساخت گروه"
                : reg
                  ? "ثبت‌نام و شروع"
                  : "ورود"}
          </button>
        </form>
        <div className="authlinks">
          {[
            ["login", "ورود"],
            ["join", "ثبت‌نام با دعوت"],
            ["recover", "رمزم را فراموش کردم"],
            ["admin", "ساخت گروه"],
          ]
            .filter(([k]) => k !== mode)
            .map(([k, l]) => (
              <button
                className="link"
                key={k}
                disabled={busy}
                onClick={() => {
                  clear();
                  setMode(k);
                }}
              >
                {l}
              </button>
            ))}
        </div>
        {back ? (
          <button onClick={back} className="light wide">
            بازگشت به داشبورد
          </button>
        ) : (
          preview && (
            <button
              className="light wide"
              disabled={busy}
              onClick={() => run("demo", {})}
            >
              ورود به نسخهٔ آزمایشی
            </button>
          )
        )}
        {preview && (
          <a className="link wide download" href="/hamgholle.zip" download>
            دانلود پروژه و راهنمای نصب
          </a>
        )}
      </section>
    </div>
  );
}
export function ReportForm({ data, day, initial, run, busy }) {
  const r = data.reports.find((r) => r.day === day),
    late = day < data.day;
  const [minutes, setMinutes] = useState(initial || r?.minutes || "");
  const [leave, setLeave] = useState(!initial && r?.minutes === 0);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const b = Object.fromEntries(new FormData(e.target));
        run("report", {
          day,
          minutes: leave ? 0 : clean(minutes),
          subject: b.subject || "",
          note: b.note || "",
          leave,
          recover: late,
        });
      }}
    >
      <p>
        {date(day, { weekday: "long" }) + "، " + date(day)} · هدف روزانه{" "}
        {num(data.me.goal)} دقیقه
      </p>
      {!late && (
        <div className="switch">
          {["مطالعه", "مرخصی"].map((l, i) => (
            <button
              type="button"
              key={l}
              onClick={() => setLeave(!!i)}
              className={leave === !!i ? "sel" : ""}
            >
              {l}
            </button>
          ))}
        </div>
      )}
      {late && (
        <div className="hint">
          یک ژتون از {num(data.stats.tokens)} ژتون مصرف می‌شود. گزارش جبرانی
          قابل ویرایش نیست.
        </div>
      )}
      {leave ? (
        <p>
          مرخصی زنجیره را حفظ می‌کند و امتیازی ندارد. {num(data.stats.leaves)}{" "}
          روز باقی مانده است. با ثبت مرخصی، گزارش قبلی امروز جایگزین می‌شود.
        </p>
      ) : (
        <>
          <label>
            مجموع مطالعه در این روز (دقیقه)
            <input
              autoFocus
              required
              inputMode="numeric"
              value={String(minutes).replace(/[0-9]/g, (d) => num(d))}
              onChange={(e) => setMinutes(e.target.value)}
              placeholder="مثلاً ۷۵"
            />
          </label>
          <div className="shortcuts">
            {[15, 30, 45, 60].map((v) => (
              <button
                type="button"
                key={v}
                onClick={() => setMinutes((clean(minutes) || 0) + v)}
                dir="ltr"
              >
                + {num(v)}
              </button>
            ))}
          </div>
          <Estimate {...{ minutes, setMinutes }} goal={data.me.goal} />
          <label>
            موضوع مطالعه (اختیاری)
            <input
              dir="auto"
              name="subject"
              maxLength={50}
              defaultValue={r?.subject}
              placeholder="مثلاً ریاضی و زبان"
            />
          </label>
          <label>
            یادداشت خصوصی (اختیاری)
            <textarea
              dir="auto"
              name="note"
              maxLength={400}
              defaultValue={r?.note}
              placeholder="امروز چه چیزی یاد گرفتی؟"
            />
          </label>
        </>
      )}
      <button disabled={busy} className="primary">
        <Check size={19} />
        {late
          ? "ثبت و مصرف یک ژتون"
          : leave
            ? "ثبت مرخصی"
            : r
              ? "ذخیره تغییرات"
              : "ثبت گزارش"}
      </button>
    </form>
  );
}
export function Admin({ data, run, busy }) {
  const [status, chooseStatus] = useState("all");
  const [q, search] = useState(""),
    [copied, copy] = useState(false);
  const { members, invites, code, club } = data;
  return (
    <div className="stack">
      <section className="panel">
        <h2>
          دعوت به <bdi>{club.title}</bdi>
        </h2>
        <p>
          برای هر نفر یک کد بساز و خصوصی به او بده. هر کد یک بار و تا ۷ روز
          معتبر است.
        </p>
        {club.demo === 1 && (
          <p className="hint">
            این گروه آزمایشی است. برای دعوت واقعی، نسخهٔ مستقل را روی سرور خودت
            اجرا کن.
          </p>
        )}
        <form
          className="inlineform"
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.target;
            copy(false);
            if (await run("invite", { label: form.label.value })) form.reset();
          }}
        >
          <input
            aria-label="نام دعوت‌شونده"
            placeholder="نام دعوت‌شونده"
            dir="auto"
            name="label"
            maxLength={30}
            required
          />
          <button
            disabled={
              busy ||
              !!data.policy.locked ||
              !!(data.policy.capacity && data.total >= data.policy.capacity)
            }
            className="primary"
          >
            <Plus />
            ساخت کد
          </button>
        </form>
        {code && (
          <div className="hint">
            <p>کد فقط همین بار نمایش داده می‌شود.</p>
            <div className="between">
              <code dir="ltr">{code}</code>
              <button
                className="link"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(code);
                    copy(true);
                  } catch {
                    window.prompt("کپی کد", code);
                  }
                }}
              >
                <Copy size={16} />
                {copied ? "کپی شد" : "کپی کد"}
              </button>
            </div>
          </div>
        )}
        {invites.map((i) => (
          <div className="between record" key={i.id}>
            <b>{i.label}</b>
            <small>تا {date(i.expires / 86400000)}</small>
            <button
              className="link"
              onClick={() => run("revoke", { id: i.id })}
            >
              لغو دعوت
            </button>
          </div>
        ))}
      </section>
      <section className="panel">
        <div className="between">
          <h2>اعضای گروه ({num(data.total)} فعال)</h2>
          <small>{num(data.activeToday)} نفر امروز مطالعه کرده‌اند</small>
        </div>
        <input
          placeholder="جست‌وجوی عضو"
          aria-label="جست‌وجوی عضو"
          value={q}
          onChange={(e) => search(e.target.value)}
        />
        <select
          className="memberFilter"
          aria-label="وضعیت گزارش امروز"
          value={status}
          onChange={(e) => chooseStatus(e.target.value)}
        >
          <option value="all">همهٔ اعضا</option>
          {["بدون گزارش", "گزارش داده", "مرخصی", "غیرفعال"].map((s) => (
            <option key={s} value={s}>
              {s} ({num(members.filter((m) => m.status === s).length)})
            </option>
          ))}
        </select>
        {!members.some(
          (m) =>
            m.name.includes(q) && (status === "all" || m.status === status),
        ) && <p>عضوی با این مشخصات پیدا نشد.</p>}
        {members
          .filter(
            (m) =>
              m.name.includes(q) && (status === "all" || m.status === status),
          )
          .map((m) => (
            <div className="row record" key={m.id}>
              <Avatar m={m} />
              <b>
                <bdi>{m.name}</bdi>
              </b>
              <small>{m.status}</small>
              {m.admin ? (
                <Shield size={19} />
              ) : (
                <button
                  className="link"
                  disabled={busy}
                  onClick={() => {
                    if (!m.active || confirm("دسترسی این عضو قطع شود؟"))
                      run("member", { id: m.id, active: !m.active });
                  }}
                >
                  {m.active ? "غیرفعال‌سازی" : "فعال‌سازی"}
                </button>
              )}
            </div>
          ))}
      </section>
    </div>
  );
}
export function History({ data, open, trail }) {
  const { day, me, club, stats, reports } = data;
  const [sel, set] = useState(Math.min(day, club.start + club.days - 1));
  const days = range(club.days).map((i) => club.start + i);
  function detail(d) {
    const r = reports.find((a) => a.day === d),
      can =
        d >= me.joined &&
        (d === day || (!r && stats.tokens > 0 && d < day && d >= day - 3));
    return (
      <div key={d} className="record">
        <div className="between">
          <div>
            <b>
              {date(d)} {d === day ? "(امروز)" : ""}
            </b>
            <small>
              {d < me.joined
                ? "قبل از عضویت"
                : d > day
                  ? "در پیش"
                  : r
                    ? r.minutes
                      ? duration(r.minutes) + (r.late ? " · جبران" : "")
                      : "مرخصی"
                    : "بدون گزارش"}
            </small>
          </div>
          {can && (
            <button className="link" onClick={() => open(d)}>
              {d === day ? (r ? "ویرایش" : "ثبت گزارش") : "جبران با ژتون"}
              <ChevronLeft size={15} />
            </button>
          )}
        </div>
        {r?.subject && (
          <strong>
            <bdi>{r.subject}</bdi>
          </strong>
        )}
        {r?.note && <p dir="auto">{r.note}</p>}
      </div>
    );
  }
  function download() {
    const csv = [
      "date,minutes,leave,recovered,subject,note",
      ...reports.map((r) =>
        [
          new Date(r.day * 86400000).toISOString().slice(0, 10),
          r.minutes,
          +!r.minutes,
          r.late,
          ...[r.subject, r.note].map(
            (t) =>
              '"' + t.replace(/^[=+@-]/, "'$&").replaceAll('"', '""') + '"',
          ),
        ].join(","),
      ),
    ].join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob(["\uFEFF" + csv], { type: "text/csv" }),
    );
    a.download = "study.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  return (
    <section className="panel">
      <div className="between">
        <h2>{trail ? club.title : "گزارش‌های من"}</h2>
        {!trail && (
          <button className="link" onClick={download}>
            <Download size={17} />
            خروجی CSV
          </button>
        )}
      </div>
      <p>
        {duration(stats.minutes)} مطالعه در {num(stats.studied)} روز ·{" "}
        {num(stats.tokens)} ژتون جبران · {num(stats.leaves)} مرخصی باقی‌مانده
      </p>
      {trail ? (
        <>
          <div className="trail">
            {days.map((d, i) => {
              const m = reports.find((a) => a.day === d)?.minutes;
              return (
                <button
                  key={d}
                  onClick={() => set(d)}
                  className={
                    (m >= me.goal
                      ? "done"
                      : m
                        ? "partial"
                        : m === 0
                          ? "rest"
                          : d < day && d >= me.joined
                            ? "miss"
                            : "") + (d === sel ? " picked" : "")
                  }
                >
                  {num(i + 1)}
                </button>
              );
            })}
          </div>
          <div className="legend">
            <span className="done">هدف کامل</span>
            <span className="partial">مطالعه</span>
            <span className="rest">مرخصی</span>
            <span className="miss">بدون گزارش</span>
          </div>
          {detail(sel)}
        </>
      ) : (
        days
          .filter((d) => d >= me.joined && d <= day)
          .reverse()
          .map(detail)
      )}
    </section>
  );
}
export function Badges({ stats: s }) {
  const items = [
    [Flag, "قدم اول", s.studied, 1, "روز مطالعه"],
    [Flame, "روی دور", s.best, 3, "روز زنجیره"],
    [Mountain, "کوه‌نورد", s.best, 7, "روز زنجیره"],
    [BookOpen, "کتاب‌خوان", Math.floor(s.minutes / 60), 10, "ساعت مطالعه"],
    [Target, "هدف‌زن", s.success, 5, "روز با هدف کامل"],
    [Trophy, "قله‌نشین", s.success, 20, "روز با هدف کامل"],
  ];
  return (
    <div className="badges">
      {items.map(([Icon, title, n, max, label]) => (
        <section className={"panel " + (n >= max ? "earned" : "")} key={title}>
          <Icon size={46} />
          <h2>{title}</h2>
          <p>
            {num(max)} {label}
          </p>
          <progress value={Math.min(max, n)} max={max} />
          <small>{n >= max ? "دریافت شد" : num(n) + " از " + num(max)}</small>
        </section>
      ))}
    </div>
  );
}
