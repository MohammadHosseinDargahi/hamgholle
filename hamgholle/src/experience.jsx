import React, { useState, useEffect } from "react";
import {
  Sun,
  Moon,
  Monitor,
  BookOpenCheck,
  CalendarPlus,
  MessagesSquare,
  X,
  ChevronLeft,
  Check,
  Sparkles,
} from "lucide-react";
import { num, clean } from "./common";
import { dayPoints } from "./rules";
import "./experience.css";
const modes = [
  ["system", "خودکار", Monitor],
  ["light", "روشن", Sun],
  ["dark", "تیره", Moon],
];
const tones = [
  ["blue", "آبی"],
  ["teal", "یشمی"],
  ["plum", "بنفش"],
];
function read(key) {
  try {
    return localStorage.getItem("hq2:" + key);
  } catch {
    return null;
  }
}
function save(key, value) {
  try {
    localStorage.setItem("hq2:" + key, value);
  } catch {}
}
export function useAppearance() {
  const [prefs, update] = useState(() => ({
    mode: modes.find(([v]) => v === read("mode"))?.[0] || "system",
    tone: tones.find(([v]) => v === read("tone"))?.[0] || "blue",
    still: read("still") === "true",
  }));
  useEffect(() => {
    const d = document.documentElement.dataset;
    const system = matchMedia("(prefers-color-scheme:dark)");
    const refresh = () => {
      d.night = String(
        prefs.mode === "dark" || (prefs.mode === "system" && system.matches),
      );
    };
    refresh();
    system.addEventListener("change", refresh);
    d.mode = prefs.mode;
    d.tone = prefs.tone;
    d.still = String(prefs.still);
    return () => system.removeEventListener("change", refresh);
  }, [prefs]);
  return {
    prefs,
    change: (key, val) => {
      save(key, String(val));
      update({ ...prefs, [key]: val });
    },
  };
}
export function Appearance({ prefs, change, show }) {
  return (
    <div className="options">
      <h3>روشنایی</h3>
      <div className="choices">
        {modes.map(([id, label, Icon]) => (
          <button
            key={id}
            aria-pressed={prefs.mode === id}
            onClick={() => change("mode", id)}
          >
            <Icon size={20} />
            {label}
          </button>
        ))}
      </div>
      <h3>رنگ اصلی</h3>
      <div className="choices">
        {tones.map(([id, label]) => (
          <button
            key={id}
            aria-pressed={prefs.tone === id}
            onClick={() => change("tone", id)}
          >
            <span className="hue" data-tone={id}>
              {prefs.tone === id && <Check size={16} />}
            </span>
            {label}
          </button>
        ))}
      </div>
      <label className="check">
        <input
          type="checkbox"
          checked={prefs.still}
          onChange={(e) => change("still", e.target.checked)}
        />
        کاهش حرکت و جلوه‌های پاداش
      </label>
      <p>
        تنظیمات در همین مرورگر ذخیره می‌شود. حالت خودکار از تم دستگاه پیروی
        می‌کند.
      </p>
      <button className="light" onClick={() => show("tour")}>
        راهنمای شروع
        <ChevronLeft size={18} />
      </button>
    </div>
  );
}
export function Welcome({ id, show }) {
  const key = "welcome:" + id;
  const [hidden, hide] = useState(() => read(key) === "done");
  if (hidden) return null;
  return (
    <div className="startTip">
      <Sparkles size={20} />
      <button onClick={() => show("tour")}>
        از کجا شروع کنم؟ <ChevronLeft size={16} />
      </button>
      <button
        aria-label="بستن راهنمای شروع"
        onClick={() => {
          save(key, "done");
          hide(true);
        }}
      >
        <X size={18} />
      </button>
    </div>
  );
}
export function Tour({ go, open, day, ended }) {
  const [i, set] = useState(0);
  const [Icon, label, body, action, fn] = [
    [
      CalendarPlus,
      "برای امروز وقت بگذار",
      "یک جلسهٔ کوتاه برای یک موضوع مشخص بچین. اگر وقتت کم است، با ده دقیقه شروع کن.",
      "برنامه‌ریزی",
      () => go("planner"),
    ],
    [
      BookOpenCheck,
      "مجموع دقیقه‌ها را ثبت کن",
      "تمام مطالعهٔ امروز را در یک گزارش بنویس. با ویرایش، مجموع قبلی جایگزین می‌شود. یادداشت این بخش خصوصی است.",
      ended ? "دیدن گزارش‌ها" : "نوشتن گزارش",
      () => (ended ? go("history") : open(day)),
    ],
    [
      MessagesSquare,
      "یک تجربه را به گروه بگو",
      "در پاتوق، حس امروز و منبعی را که به کارت آمد با هم‌گروهی‌هایت در میان بگذار. انتشار اختیاری است.",
      "رفتن به پاتوق",
      () => go("community"),
    ],
  ][i];
  return (
    <div className="tour">
      <Icon size={42} />
      <small>گام {num(i + 1)} از ۳</small>
      <progress value={i + 1} max="3" />
      <h2>{label}</h2>
      <p>{body}</p>
      <button className="primary" onClick={fn}>
        {action}
      </button>
      <div className="row">
        {!!i && (
          <button className="light" onClick={() => set(i - 1)}>
            قبلی
          </button>
        )}
        {i < 2 && (
          <button className="light" onClick={() => set(i + 1)}>
            گام بعد
            <ChevronLeft size={16} />
          </button>
        )}
      </div>
    </div>
  );
}
export function Estimate({ minutes, goal, setMinutes }) {
  const m = clean(minutes),
    ok = Number.isInteger(m) && m >= 0 && m <= 960;
  return (
    <div className="estimate">
      <div>
        <b aria-live="polite">
          {ok
            ? num(dayPoints(m, goal)) + " امتیاز این روز"
            : "عدد صحیح تا ۹۶۰ وارد کن"}
        </b>
        <button type="button" className="link" onClick={() => setMinutes(goal)}>
          برابر با هدف ({num(goal)})
        </button>
      </div>
      <progress
        aria-label="پیشرفت هدف روزانه"
        value={ok ? Math.min(goal, m) : 0}
        max={goal}
      />
    </div>
  );
}
export function Reward() {
  return (
    <div aria-hidden="true" className="burst">
      {Array.from({ length: 14 }, (_, i) => (
        <i
          key={i}
          style={{
            "--x": (i - 6.5) * 20 + "px",
            "--y": -65 - ((i * 37) % 88) + "px",
          }}
        />
      ))}
    </div>
  );
}
