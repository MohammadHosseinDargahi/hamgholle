import React, { useEffect, useRef, useState } from "react";
import { X, ChevronLeft, ChevronDown } from "lucide-react";
export const num = (n) => Number(n).toLocaleString("fa-IR");
export const clean = (s) =>
  Number(String(s).replace(/[۰-۹٠-٩]/g, (d) => d.charCodeAt(0) & 15));
export const date = (d, options = { day: "numeric", month: "long" }) =>
  new Date(d * 86400000).toLocaleDateString("fa-IR", {
    ...options,
    timeZone: "UTC",
  });
export const range = (n) => Array.from({ length: n }, (_, i) => i);
export const duration = (m) =>
  [
    m >= 60 ? num(Math.floor(m / 60)) + " ساعت" : "",
    m % 60 || !m ? num(m % 60) + " دقیقه" : "",
  ]
    .filter(Boolean)
    .join(" و ");
export const level = (xp) => Math.floor(xp / 500) + 1;
export const deadlines =
  "روز مطالعه از ساعت ۳ بامداد به وقت تهران تا ساعت ۳ بامداد بعدی است.";
export function Avatar({ m, size = 40 }) {
  return (
    <img
      className={"avatar ring" + (m.frame || 0)}
      alt=""
      width={size}
      height={size}
      src={
        m.version
          ? "/api/photo/" + m.id + "/" + m.version
          : "/person" + m.avatar + ".svg"
      }
    />
  );
}
export function Brand() {
  return (
    <div className="brand">
      <img width="47" src="/logo.svg" alt="" />
      هم‌قله
    </div>
  );
}
export function Modal({ title, close, children }) {
  const ref = useRef();
  useEffect(() => {
    const d = ref.current;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <section>
        <div className="between">
          <h2>{title}</h2>
          <button className="icon" aria-label="بستن" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </section>
    </dialog>
  );
}
export function Medal({ rank }) {
  return rank <= 3 ? (
    <span className={"place p" + rank}>
      <svg viewBox="0 0 36 40" aria-hidden="true">
        <path d="M5 1h10l7 16H12Z" fill="#5464dd" />
        <path d="M31 1H21l-7 16h10Z" fill="#93acff" />
        <circle cx="18" cy="24" r="14" fill="currentColor" />
        <circle
          cx="18"
          cy="24"
          r="11"
          stroke="#fff"
          strokeOpacity=".64"
          strokeWidth="1.8"
          fill="none"
        />
      </svg>
      <b>{num(rank)}</b>
    </span>
  ) : (
    <span className="place">{num(rank)}</span>
  );
}
export function Ranking({ data, full, go, visit }) {
  const { board, me } = data;
  return (
    <section className="panel ranking">
      <div className="between">
        <h2>{full ? "رتبه‌بندی گروه" : "نفرات برتر"}</h2>
        {!full && (
          <button className="link" onClick={() => go("rank")}>
            مشاهده همه <ChevronLeft size={16} />
          </button>
        )}
      </div>
      {full && (
        <p>
          بر اساس مجموع امتیازهای این چالش. هر نفر در روز حداکثر ۱۰۰ امتیاز
          می‌گیرد.
        </p>
      )}
      {!board.length && <p>هنوز کسی در رتبه‌بندی حضور ندارد.</p>}
      {board.slice(0, full ? undefined : 4).map((m) => (
        <div
          key={m.id}
          className={"row person " + (me.id === m.id ? "mine" : "")}
        >
          <Medal rank={m.rank} />
          <button onClick={() => visit(m)} aria-label={"پروفایل " + m.name}>
            <Avatar m={m} size={38} />
          </button>
          <strong>
            <bdi>{m.name}</bdi>
            {me.id === m.id && " (تو)"}
          </strong>
          <span className="xp">
            {num(m.xp)} <small>امتیاز</small>
          </span>
        </div>
      ))}
      {!me.visible && <p>نام تو در این فهرست مخفی است.</p>}
    </section>
  );
}
export function Chart({ data }) {
  const { reports, day, me } = data;
  const [offset, setOffset] = useState(0);
  const [selected, select] = useState(null);
  const end = day - offset * 7;
  const bars = range(7).map((i) => {
    const d = end - 6 + i;
    return { d, m: reports.find((r) => r.day === d)?.minutes };
  });
  const max =
    Math.ceil(Math.max(me.goal, ...bars.map((b) => b.m || 0)) / 4 / 15) *
    15 *
    4;
  const total = bars.reduce((s, b) => s + (b.m || 0), 0);
  return (
    <section className="panel chart">
      <div className="between">
        <h2>روند مطالعه</h2>
        <label className="picker">
          <select
            aria-label="بازه نمودار"
            value={offset}
            onChange={(e) => {
              setOffset(+e.target.value);
              select(null);
            }}
          >
            {range(Math.max(1, Math.ceil((day - me.joined + 1) / 7))).map(
              (i) => (
                <option value={i} key={i}>
                  {i === 0 ? "۷ روز اخیر" : num(i) + " هفته قبل"}
                </option>
              ),
            )}
          </select>
          <ChevronDown size={15} />
        </label>
      </div>
      <div className="chartsub between">
        <strong>{duration(total)}</strong>
        <span>هدف روزانه · {num(me.goal)} دقیقه</span>
      </div>
      <div className="plot" aria-label="زمان مطالعه به دقیقه">
        {range(5).map((i) => (
          <div className="line" style={{ bottom: i * 25 + "%" }} key={i}>
            <span>{num((i * max) / 4)}</span>
          </div>
        ))}
        <div
          className="goalLine"
          style={{ bottom: (me.goal * 100) / max + "%" }}
        />
        <div className="bars">
          {bars.map(({ d, m }) => (
            <button
              className={
                "bar " +
                (d === day ? "current" : "") +
                (selected === d ? " selected" : "")
              }
              key={d}
              onClick={() => select(d === selected ? null : d)}
              onBlur={() => select(null)}
              aria-label={
                date(d) +
                " " +
                (m == null ? "بدون گزارش" : m ? duration(m) : "مرخصی")
              }
            >
              <div style={{ height: (100 * (m || 0)) / max + "%" }} />
              <small>
                <span className="longday">
                  {d === day ? "امروز" : date(d, { weekday: "long" })}
                </span>
                <span className="shortday">
                  {d === day ? "امروز" : date(d, { day: "numeric" })}
                </span>
              </small>
              <span>
                {m == null
                  ? "بدون گزارش"
                  : m === 0
                    ? "مرخصی"
                    : num(m) + " دقیقه"}
              </span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
export function Art({ type }) {
  const colors = [
    ["#6bd8be", "#09aa8f"],
    ["#ffb442", "#ff522b"],
    ["#ffd956", "#ff9c05"],
    ["#b6a4ff", "#7750e9"],
  ][type];
  return (
    <svg className="art" viewBox="0 0 56 56" aria-hidden="true">
      <defs>
        <linearGradient id={"c" + type} x2=".35" y2="1">
          <stop stopColor={colors[0]} />
          <stop offset="1" stopColor={colors[1]} />
        </linearGradient>
      </defs>
      <g fill={"url(#c" + type + ")"}>
        {
          [
            <g key="0">
              <circle cx="28" cy="28" r="22" />
              <circle cx="28" cy="28" r="17" fill="#e5fff6" />
              <path
                d="M28 16V29L36 34"
                stroke="#13b298"
                strokeWidth="4.5"
                fill="none"
                strokeLinecap="round"
              />
            </g>,
            <g key="1">
              <path d="M25 3Q44 10 40 27Q45 25 45 18C61 50 24 61 11 43Q2 30 16 17Q15 25 20 26Q29 17 25 3" />
              <path
                fill="#ffe690"
                d="M28 50C15 48 20 37 27 32Q30 28 30 24Q47 43 28 50"
              />
            </g>,
            <path
              key="2"
              d="M24 7Q28 -1 32 7L38 19 50 21Q57 22 52 28L42 37 44 49Q45 55 38 52L28 46 17 52Q10 55 12 47L14 36 5 27Q0 22 7 21L19 19Z"
            />,
            <g key="3">
              <path
                d="M17 14H6Q7 29 22 30M39 14H50Q49 29 34 30"
                stroke={colors[1]}
                strokeWidth="4"
                fill="none"
              />
              <path d="M13 9Q13 6 16 6H40Q43 6 43 9C43 30 38 34 31 36V43H38Q41 43 41 50H15Q15 43 18 43H25V36Q12 33 13 9" />
              <path
                fill="white"
                d="m28 12 2.8 5.4 6 .9 -4.4 4.3 1.1 6 -5.5 -2.9 -5.5 2.9 1 -6 -4.3 -4.3 6 -.9Z"
              />
            </g>,
          ][type]
        }
      </g>
    </svg>
  );
}
