import React, { useState } from "react";
import {
  KeyRound,
  Eye,
  EyeOff,
  ShieldCheck,
  Copy,
  LockKeyhole,
  MonitorSmartphone,
  Settings2,
  BellRing,
  Megaphone,
  ChevronLeft,
  Check,
  UsersRound,
} from "lucide-react";
import { num, clean } from "./common";
import { studyMinute } from "./plan-rules";
import "./access.css";

export function Password({
  label = "رمز عبور",
  name = "password",
  fresh = false,
}) {
  const [visible, toggle] = useState(false);
  return (
    <div className="passWrap">
      <label>
        {label}
        <input
          dir="ltr"
          type={visible ? "text" : "password"}
          autoComplete={fresh ? "new-password" : "current-password"}
          required
          name={name}
          minLength={8}
          maxLength={128}
          placeholder="حداقل ۸ نویسه"
        />
      </label>
      <button
        type="button"
        aria-pressed={visible}
        aria-label={visible ? "پنهان کردن رمز" : "نمایش رمز"}
        onClick={() => toggle((v) => !v)}
      >
        {visible ? <EyeOff size={19} /> : <Eye size={19} />}
      </button>
    </div>
  );
}
export function Security({ data, run, busy, clear }) {
  const [mode, setMode] = useState(""),
    [key, setKey] = useState(""),
    [copied, copy] = useState(false);
  const { enabled, hasKey, sessions } = data.access;
  function choose(next) {
    clear();
    setMode(next);
    setKey("");
    copy(false);
  }
  async function submit(e) {
    e.preventDefault();
    const b = Object.fromEntries(new FormData(e.currentTarget));
    const result = await run("security", { ...b, action: mode });
    if (result) {
      if (mode === "key") setKey(result);
      setMode("");
    }
  }
  return (
    <div className="safeWrap">
      <div className="safeIntro">
        <img alt="" src="/safe.svg" />
        <div>
          <h3>امنیت حساب</h3>
          <p>
            {enabled
              ? hasKey
                ? "کد بازیابی فعال است."
                : "یک کد بازیابی برای روزی که رمزت را فراموش می‌کنی، بساز."
              : "برای استفاده از این بخش با حساب ثبت‌شده وارد شو."}
          </p>
        </div>
      </div>
      {enabled && key && (
        <div className="safeSecret">
          <strong>فقط همین بار نمایش داده می‌شود</strong>
          <p>
            این کد شخصی را در جای امن نگه دار. با ساخت کد تازه، کد قبلی باطل
            می‌شود.
          </p>
          <code dir="ltr">{key}</code>
          <button
            className="light"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(key);
                copy(true);
              } catch {
                window.prompt("کد را کپی کن", key);
              }
            }}
          >
            {copied ? <Check size={17} /> : <Copy size={17} />}
            {copied ? "کپی شد" : "کپی کد"}
          </button>
          <button className="primary" onClick={() => choose("")}>
            ذخیره کردم
          </button>
        </div>
      )}
      {enabled && !key && !mode && (
        <div className="safeList">
          {[
            [
              KeyRound,
              "key",
              hasKey ? "جایگزینی کد بازیابی" : "ساخت کد بازیابی",
              "کد یک‌بارمصرف برای بازگشت به حساب",
            ],
            [
              LockKeyhole,
              "password",
              "تغییر رمز عبور",
              "نشست‌های قبلی و کد بازیابی باطل می‌شوند.",
            ],
            [
              MonitorSmartphone,
              "others",
              "خروج از نشست‌های دیگر",
              num(sessions) + " نشست فعال با احتساب این نشست",
            ],
          ].map(([Icon, action, title, description]) => (
            <button key={action} onClick={() => choose(action)}>
              <Icon size={22} />
              <span>
                <strong>{title}</strong>
                <small>{description}</small>
              </span>
              <ChevronLeft size={18} />
            </button>
          ))}
        </div>
      )}
      {enabled && mode && (
        <form className="safeForm" onSubmit={submit}>
          <h3>
            {
              {
                key: "ساخت کد بازیابی تازه",
                password: "تغییر رمز عبور",
                others: "خروج از نشست‌های دیگر",
              }[mode]
            }
          </h3>
          <Password name="current" label="رمز فعلی" />
          {mode === "password" && <Password label="رمز جدید" fresh />}
          <p>
            {
              {
                key: "کد قبلی، در صورت وجود، دیگر قابل استفاده نخواهد بود.",
                others:
                  "فقط همین نشست باز می‌ماند. اعلان دستگاه‌های دیگر قطع می‌شود.",
                password:
                  "پس از تغییر رمز، کد بازیابی جدید بساز و اعلان این دستگاه را دوباره تنظیم کن.",
              }[mode]
            }
          </p>
          <button className="primary" disabled={busy}>
            {
              {
                key: "دریافت کد",
                others: "تأیید خروج",
                password: "ثبت رمز جدید",
              }[mode]
            }
          </button>
          <button
            type="button"
            disabled={busy}
            className="light"
            onClick={() => choose("")}
          >
            انصراف
          </button>
        </form>
      )}
    </div>
  );
}
export function Notice({ data, show }) {
  return (
    <>
      {data.policy.notice && (
        <section className="clubNotice">
          <Megaphone size={22} />
          <div>
            <b>پیام مدیر چالش</b>
            <p dir="auto">{data.policy.notice}</p>
          </div>
        </section>
      )}
      {data.access.enabled && !data.access.hasKey && (
        <button className="safeCall" onClick={() => show("security")}>
          <ShieldCheck size={20} />
          کد بازیابی حسابت را بساز
          <ChevronLeft size={17} />
        </button>
      )}
    </>
  );
}
export function Manage({ data, busy, run }) {
  const { policy, total, club } = data;
  const [locked, setLock] = useState(!!policy.locked);
  return (
    <section className="panel managePolicy">
      <div className="between">
        <h2>
          <Settings2 size={20} />
          تنظیمات چالش
        </h2>
        <b className="admitBadge">
          {data.day >= club.start + club.days
            ? "پایان چالش"
            : policy.locked
              ? "عضوگیری بسته"
              : policy.capacity && total >= policy.capacity
                ? "ظرفیت تکمیل"
                : "عضوگیری باز"}
        </b>
      </div>
      <div className="policyMeter">
        <UsersRound size={19} />
        <strong>{num(total)} عضو فعال</strong>
        <small>
          {policy.capacity
            ? num(policy.capacity - total) + " جای خالی"
            : "بدون سقف عضویت"}
        </small>
      </div>
      {policy.capacity > 0 && (
        <progress max={policy.capacity} value={total} aria-label="ظرفیت چالش" />
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          run("policy", {
            capacity: clean(f.get("capacity")),
            locked,
            notice: f.get("notice"),
          });
        }}
      >
        <div className="manageRow">
          <label>
            ظرفیت با احتساب مدیر
            <input
              inputMode="numeric"
              name="capacity"
              defaultValue={num(policy.capacity)}
              required
              maxLength={3}
            />
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={locked}
              onChange={(e) => setLock(e.target.checked)}
            />
            توقف عضوگیری
          </label>
        </div>
        <small>
          صفر یعنی بدون محدودیت. با توقف عضوگیری، دعوت‌های قبلی هم تا بازگشایی
          قابل استفاده نیستند و تاریخ انقضا تغییر نمی‌کند.
        </small>
        <label>
          پیام روی داشبورد اعضا
          <textarea
            dir="auto"
            name="notice"
            defaultValue={policy.notice}
            rows="2"
            placeholder="مثلاً جمعه ساعت ۱۸ جلسهٔ مرور داریم."
            maxLength={240}
          />
        </label>
        <small>برای برداشتن پیام، متن را پاک کن و تنظیمات را ذخیره کن.</small>
        <button disabled={busy} className="primary">
          ذخیرهٔ تنظیمات چالش
        </button>
      </form>
    </section>
  );
}
const toClock = (n) =>
  [Math.floor(n / 60) % 24, n % 60]
    .map((i) => String(i).padStart(2, "0"))
    .join(":");
function keyBytes(key) {
  return Uint8Array.from(atob(key.replace(/-/g, "+").replace(/_/g, "/")), (c) =>
    c.charCodeAt(0),
  );
}
export function Device({ data, busy, run, go }) {
  const { alerts } = data;
  const available = !!(
    alerts.publicKey &&
    "serviceWorker" in navigator &&
    window.PushManager &&
    window.Notification
  );
  const [lessons, setLessons] = useState(
      alerts.lessons == null || !!alerts.lessons,
    ),
    [daily, setDaily] = useState(alerts.daily >= 0),
    [problem, fail] = useState(""),
    [pending, set] = useState(false);
  const enabled = alerts.daily !== undefined;
  async function submit(e) {
    e.preventDefault();
    const [h, m] = e.currentTarget.elements
      .namedItem("at")
      .value.split(":")
      .map(Number);
    fail("");
    set(true);
    try {
      if (!lessons && !daily) throw Error("حداقل یک نوع اعلان را انتخاب کن.");
      if ((await Notification.requestPermission()) !== "granted")
        throw Error("اجازهٔ اعلان در مرورگر فعال نیست.");
      const sw = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise((_, reject) =>
          setTimeout(
            () => reject(Error("راه‌اندازی اعلان طول کشید. دوباره امتحان کن.")),
            7000,
          ),
        ),
      ]);
      const sub =
        (await sw.pushManager.getSubscription()) ||
        (await sw.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: keyBytes(alerts.publicKey),
        }));
      await run("alerts", {
        subscription: sub.toJSON(),
        lessons,
        daily: daily ? studyMinute(h * 60 + m) : -1,
      });
    } catch (e) {
      fail(
        e.name === "Error"
          ? e.message
          : "اتصال به سرویس اعلان ممکن نشد. مجوز مرورگر و اتصال را بررسی کن.",
      );
    } finally {
      set(false);
    }
  }
  return (
    <div className="deviceSettings">
      <h3>
        <BellRing size={19} />
        اعلان این دستگاه
      </h3>
      {available ? (
        <form onSubmit={submit}>
          <label className="check">
            <input
              type="checkbox"
              checked={lessons}
              onChange={(e) => setLessons(e.target.checked)}
            />
            جلسه‌هایی که یادآوری دارند
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={daily}
              onChange={(e) => setDaily(e.target.checked)}
            />
            اگر امروز گزارشی ثبت نکردم
          </label>
          <label hidden={!daily} style={!daily ? { display: "none" } : {}}>
            ساعت یادآوری به وقت تهران
            <input
              type="time"
              dir="ltr"
              name="at"
              defaultValue={toClock(alerts.daily >= 0 ? alerts.daily : 1260)}
              required
            />
          </label>
          <p>
            اطلاعات خصوصی جلسه در اعلان نمی‌آید. با خروج یا انقضای این نشست،
            اعلان قطع می‌شود.
          </p>
          {problem && (
            <p className="error" role="alert">
              {problem}
            </p>
          )}
          <button className="primary" disabled={busy || pending}>
            {enabled ? "به‌روزرسانی اعلان" : "فعال‌سازی اعلان"}
          </button>
        </form>
      ) : (
        <p>
          {alerts.publicKey
            ? "مرورگر یا حالت فعلی از اعلان پشتیبانی نمی‌کند. در آیفون از برنامهٔ نصب‌شده استفاده کن."
            : "اعلان در حالت بسته روی این سرور فعال نشده است. از بخش برنامهٔ من، یادآوری جلسه را به تقویم گوشی اضافه کن."}
        </p>
      )}
      {enabled && (
        <button
          className="light wide"
          disabled={busy || pending}
          onClick={() => run("alerts", { action: "disable" })}
        >
          قطع اعلان این نشست
        </button>
      )}
    </div>
  );
}
