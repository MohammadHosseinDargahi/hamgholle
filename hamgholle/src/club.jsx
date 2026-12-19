import React, { useEffect, useState, useRef } from "react";
import {
  Store,
  Trophy,
  Timer,
  Swords,
  ChevronLeft,
  Check,
  Star,
  Headphones,
  BookOpen,
  Flame,
  Compass,
} from "lucide-react";
import { num, date, Avatar, Medal, Modal } from "./common";
import { leagues, tier, growth, stage, saturday, catalog } from "./rules";
import "./club.css";
const tabs = [
  ["camp", "همراه من", Compass],
  ["shop", "فروشگاه", Store],
  ["league", "لیگ هفتگی", Trophy],
  ["races", "رقابت دونفره", Swords],
  ["room", "اتاق تمرکز", Headphones],
];
export const clock = (seconds) =>
  [Math.floor(seconds / 60), seconds % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":")
    .replace(/\d/g, (d) => num(d));
const equipped = (list, group) =>
  catalog.find((i) => list.includes(i.id) && i.group === group);
export function Fox({ items = [], days = 0 }) {
  const color = equipped(items, "scarf")?.color || "#455beb",
    wear = equipped(items, "wear");
  return (
    <div
      className="fandogh"
      role="img"
      aria-label={"فندق، " + growth[stage(days)][0]}
      style={{ "--fox-size": 0.78 + 0.055 * stage(days) }}
    >
      <img src="/fandogh.svg" alt="" />
      <svg viewBox="0 0 320 260" aria-hidden="true">
        <g fill={color}>
          <path d="M127 172Q91 165 68 182L81 189L74 202Q94 201 128 185Z" />
          <path d="M106 166Q165 187 225 166L222 183Q166 205 108 183Z" />
          <path
            fill="#051840"
            opacity=".2"
            d="M110 180Q164 196 223 179L222 185Q166 205 108 185Z"
          />
        </g>
        <circle cx="132" cy="183" r="9" fill="#ffd154" />
        <path
          d="M132 176L134 181L139 182L135 185L136 190L132 187L128 190L129 185L125 182L130 181Z"
          fill="white"
        />
      </svg>
      {wear && <img src={"/fox-" + wear.id + ".svg"} alt="" />}
    </div>
  );
}
function Coin({ amount }) {
  return (
    <span className="gold">
      <span aria-hidden="true">★</span>
      {num(amount)} سکه
    </span>
  );
}
function Stage({ play, items = play.worn }) {
  const sky = equipped(items, "sky")?.id || "morning";
  return (
    <div className={"habitat " + sky}>
      <i className="orb" />
      <i className="ridge" />
      <i className="spark s1">✦</i>
      <i className="spark s2">✧</i>
      <i className="spark s3">✦</i>
      <Fox items={items} days={play.days} />
    </div>
  );
}
export function CampLink({ data, enter }) {
  const { play, day, reports, me } = data;
  const r = reports.find((r) => r.day === day);
  const need = play.target.target - (r?.minutes || 0);
  const invites = play.races.filter(
    (x) => x.incoming && x.start === null,
  ).length;
  const message =
    day >= data.club.start + data.club.days
      ? "نتیجهٔ چالشت را ببین."
      : r?.minutes === 0
        ? "امروز روز استراحت توست."
        : need > 0
          ? num(need) + " دقیقه تا پایان مأموریت امروز"
          : r.minutes >= me.goal
            ? "هدف امروز کامل شد. وقت استراحته!"
            : "مأموریت امروز انجام شد!";
  return (
    <div className="campLink">
      <button className="campInvite" onClick={() => enter("camp")}>
        <Stage play={play} />
        <span>
          <b>فندق، همراه تو</b>
          <small>{message}</small>
        </span>
        <ChevronLeft size={18} />
      </button>
      <div className="campLinks">
        <button onClick={() => enter("shop")}>
          <Coin amount={play.balance} />
          <small>فروشگاه</small>
        </button>
        <button onClick={() => enter("league")}>
          <span className={"leagueBadge tier" + tier(play.week)}>
            <Trophy size={16} />
            {leagues[tier(play.week)][0]}
          </span>
          <small>لیگ هفتگی</small>
        </button>
        <button onClick={() => enter(invites ? "races" : "room")}>
          {invites ? (
            <>
              <b>{num(invites)} دعوت</b>
              <small>رقابت دونفره</small>
            </>
          ) : (
            <>
              <b>
                <Headphones size={16} /> {num(play.room.length)} نفر
              </b>
              <small>اتاق تمرکز</small>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
export function useFocus(me, timer, watch, initial) {
  // Serialize changes so a refresh after a pause cannot overtake the leave request.
  const queue = useRef(Promise.resolve());
  const [share, setShare] = useState(false),
    [people, list] = useState(null),
    [problem, warn] = useState(false);
  const id = me?.id,
    connected = watch || (share && timer.end > 0);
  useEffect(() => {
    setShare(false);
    list(null);
    warn(false);
  }, [id]);
  useEffect(() => {
    if (!id) return;
    let closed = false;
    const sending = share && timer.end > 0;
    function ping(stop = false) {
      queue.current = queue.current.then(() => sendPresence(stop));
    }
    async function sendPresence(stop) {
      if (closed && !stop) return;
      const seconds = stop
        ? 0
        : sending
          ? Math.max(
              0,
              Math.min(3600, Math.ceil((timer.end - Date.now()) / 1000)),
            )
          : undefined;
      try {
        const response = await fetch("/api/focus", {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-HQ": "1" },
          body: JSON.stringify({ seconds, asMember: id }),
          keepalive: stop,
          signal: AbortSignal.timeout(8000),
        });
        if (!response.ok) throw Error();
        const result = await response.json();
        if (!closed && !stop) {
          list(result.room);
          warn(false);
        }
      } catch {
        if (!closed && !stop) warn(true);
      }
    }
    if (!connected) {
      list(null);
      return;
    }
    ping();
    const interval = setInterval(() => ping(), sending ? 20000 : 15000);
    const exit = () => {
      if (sending) ping(true);
    };
    window.addEventListener("pagehide", exit);
    return () => {
      closed = true;
      clearInterval(interval);
      window.removeEventListener("pagehide", exit);
      exit();
    };
  }, [id, share, timer.end, connected]);
  return { share, setShare, people: people || initial || [], problem };
}
export function RoomToggle({ room }) {
  return (
    <>
      <label className="check roomToggle">
        <input
          type="checkbox"
          checked={room.share}
          onChange={(e) => room.setShare(e.target.checked)}
        />
        هنگام تمرکز در اتاق گروه دیده شوم
      </label>
      {room.problem && (
        <small role="alert">
          ارتباط با اتاق قطع است. تایمر روی دستگاه ادامه دارد.
        </small>
      )}
    </>
  );
}
function Camp({ data, enter, open, go }) {
  const { play, day, me, club, cards, reports } = data;
  const r = reports.find((r) => r.day === day),
    minutes = r?.minutes || 0,
    stop = day >= club.start + club.days || r?.minutes === 0;
  const next = growth[stage(play.days) + 1],
    reviewed = cards.filter((c) => c.reviewed === day).length;
  const missions = [
    [
      BookOpen,
      "مطالعهٔ پیشنهادی",
      play.target.target,
      minutes,
      "دقیقه",
      () => open(day),
      stop,
    ],
    [Flame, "هدف شخصی", me.goal, minutes, "دقیقه", () => open(day), stop],
    [Star, "مرور یک کارت", 1, reviewed, "کارت", () => go("review"), false],
  ];
  return (
    <div className="clubDuo">
      <section className="panel growing">
        <Stage play={play} />
        <div className="between">
          <h2>فندق، {growth[stage(play.days)][0]}</h2>
          <Coin amount={play.balance} />
        </div>
        <p>
          {num(play.days)} روز با هم مطالعه کردید.{" "}
          {next
            ? num(next[1] - play.days) + " روز دیگر تا مرحلهٔ «" + next[0] + "»."
            : "به بالاترین مرحله رسیدید!"}
        </p>
        <progress value={play.days} max={next?.[1] || 30} />
        <small>با هر روز مطالعهٔ حداقل ۱۰ دقیقه‌ای، فندق رشد می‌کند.</small>
        <button className="light wide" onClick={() => enter("shop")}>
          <Store size={18} />
          انتخاب ظاهر فندق
        </button>
      </section>
      <section className="panel missions">
        <div className="between">
          <h2>مأموریت‌های امروز</h2>
          <span className="dayCount">
            {num(missions.filter((x) => x[3] >= x[2]).length)} از ۳
          </span>
        </div>
        <p>
          {stop
            ? "می‌توانی کارت‌هایت را مرور کنی."
            : play.target.days
              ? "در ۷ روز قبل، میانگین مطالعه‌ات در " +
                num(play.target.days) +
                " روز فعال، تا سقف هدف روزانه، " +
                num(play.target.avg) +
                " دقیقه بود."
              : "اولین قدم را با یک جلسهٔ کوتاه شروع کن."}
        </p>
        {missions.map(([I, t, max, n, unit, fn, disabled]) => (
          <button
            key={t}
            disabled={disabled}
            className={"mission " + (n >= max ? "success" : "")}
            onClick={fn}
          >
            <span className="questIcon">{n >= max ? <Check /> : <I />}</span>
            <span>
              <strong>{t}</strong>
              <small>
                {n >= max
                  ? "انجام شد"
                  : num(n) + " از " + num(max) + " " + unit}
              </small>
              <progress max={max} value={Math.min(n, max)} />
            </span>
            <ChevronLeft size={18} />
          </button>
        ))}
        <button className="link" onClick={() => enter("room")}>
          <Headphones size={17} />
          همراه گروه تمرکز کن
          <ChevronLeft size={16} />
        </button>
      </section>
    </div>
  );
}
function Shop({ data, busy, run }) {
  const { play } = data;
  const [choice, pick] = useState(null);
  const confirm = async () => {
    if (await run("equip", { item: choice.id, buy: true, wear: true }))
      pick(null);
  };
  return (
    <>
      <div className="panel wallet">
        <Stage play={play} />
        <div>
          <div className="between">
            <h2>کیف سکه</h2>
            <Coin amount={play.balance} />
          </div>
          <p>
            ۱۰ دقیقه مطالعه ۵ سکه دارد. با تکمیل هدف روزانه ۵ سکهٔ دیگر می‌گیری.
          </p>
          <small>
            سهم امروزت {num(play.pending)} سکه است و ساعت ۳ بامداد تهران به
            موجودی اضافه می‌شود.
          </small>
        </div>
      </div>
      <div className="shopGrid">
        {catalog.map((item) => {
          const owned = play.owned.includes(item.id),
            worn = play.worn.includes(item.id),
            afford = play.balance >= item.price;
          return (
            <section className="panel product" key={item.id}>
              <Stage play={play} items={[item.id]} />
              <div className="between">
                <b>{item.title}</b>
                {owned ? <small>خریده‌ای</small> : <Coin amount={item.price} />}
              </div>
              <button
                disabled={busy || (!owned && !afford)}
                className={(owned ? "light" : "primary") + " wide"}
                onClick={() =>
                  owned
                    ? run("equip", { item: item.id, wear: !worn })
                    : pick(item)
                }
              >
                {owned
                  ? worn
                    ? "برداشتن"
                    : "استفاده"
                  : afford
                    ? "خرید"
                    : num(item.price - play.balance) + " سکهٔ دیگر لازم داری"}
              </button>
            </section>
          );
        })}
      </div>
      {choice && (
        <Modal title="تأیید خرید" close={() => pick(null)}>
          <Stage
            play={play}
            items={play.worn
              .filter((x) => equipped([x], choice.group) == null)
              .concat(choice.id)}
          />
          <p>
            «{choice.title}» را با {num(choice.price)} سکه می‌خری؟ پس از خرید{" "}
            {num(play.balance - choice.price)} سکه می‌ماند.
          </p>
          <button disabled={busy} className="primary wide" onClick={confirm}>
            خرید و استفاده
          </button>
        </Modal>
      )}
    </>
  );
}
function League({ data, visit }) {
  const [previous, switchWeek] = useState(false),
    first = saturday(data.day) - (previous ? 7 : 0),
    period = previous ? "previous" : "week";
  const points = data.play[period],
    t = tier(points),
    next = leagues[t + 1];
  const board = data.board
    .slice()
    .filter((m) => m[period] > 0)
    .sort((a, b) => b[period] - a[period]);
  let rank = 0;
  return (
    <>
      <section className="panel leagueHead">
        <div className="between">
          <div>
            <h2>لیگ {leagues[t][0]}</h2>
            <small>
              شنبه {date(first)} تا جمعه {date(first + 6)}
            </small>
          </div>
          <div className="switch">
            {["این هفته", "هفتهٔ قبل"].map((s, i) => (
              <button
                key={s}
                className={previous === !!i ? "sel" : ""}
                onClick={() => switchWeek(!!i)}
              >
                {s}
              </button>
            ))}
          </div>
        </div>
        <div className="levels">
          {leagues.map(([title, min], i) => (
            <div
              key={title}
              className={"tier" + i + (i === t ? " achieved" : "")}
            >
              <Trophy size={22} />
              <b>{title}</b>
              <small>{num(min)} امتیاز</small>
            </div>
          ))}
        </div>
        <progress max={500} value={Math.min(500, points)} />
        <p>
          امتیاز تو در این بازه {num(points)} است.
          {!previous && next
            ? " تا " +
              next[0] +
              "، " +
              num(next[1] - points) +
              " امتیاز دیگر لازم داری."
            : ""}
        </p>
      </section>
      <section className="panel ranking">
        <h2>جدول هفتگی گروه</h2>
        {!board.length && <p>در این بازه هنوز امتیازی ثبت نشده است.</p>}
        {board.map((m, i) => {
          if (i === 0 || board[i - 1][period] !== m[period]) rank = i + 1;
          return (
            <div
              key={m.id}
              className={"row person " + (m.id === data.me.id ? "mine" : "")}
            >
              <Medal rank={rank} />
              <button aria-label={"پروفایل " + m.name} onClick={() => visit(m)}>
                <Avatar m={m} size={36} />
              </button>
              <strong>
                <bdi>{m.name}</bdi>
              </strong>
              <span className="xp">
                {num(m[period])} <small>امتیاز</small>
              </span>
            </div>
          );
        })}
      </section>
    </>
  );
}
function Races({ data, run, busy, show }) {
  const { day, me, board, play, club } = data;
  const [choice, pick] = useState("");
  const open = day + 3 <= club.start + club.days;
  const active = play.races.some((r) => r.start !== null && r.start + 3 > day);
  const others = board.filter(
    (m) =>
      m.id !== me.id &&
      !play.races.some((r) => r.start === null && r.other === m.id),
  );
  return (
    <>
      <section className="panel race">
        <h2>سه روز، دو هم‌گروهی</h2>
        <p>
          رقابت از روز پذیرش شروع می‌شود. هر نفر با رسیدن به هدف خودش روزانه تا
          ۱۰۰ امتیاز می‌گیرد. دعوت تا پایان فردای روز ارسال معتبر است.
        </p>
        {!me.visible ? (
          <button className="link" onClick={() => show("profile")}>
            فعال کردن نمایش در رتبه‌بندی
          </button>
        ) : !open ? (
          <p>کمتر از سه روز از چالش باقی مانده است.</p>
        ) : (
          !active &&
          (!others.length ? (
            <p>فعلاً کسی برای دعوت در دسترس نیست.</p>
          ) : (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (await run("race", { action: "invite", to: +choice }))
                  pick("");
              }}
            >
              <select
                required
                value={choice}
                onChange={(e) => pick(e.target.value)}
                aria-label="انتخاب هم‌گروهی"
              >
                <option value="">انتخاب هم‌گروهی</option>
                {others.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </select>
              <button className="primary" disabled={busy || !choice}>
                ارسال دعوت
              </button>
            </form>
          ))
        )}
      </section>
      {play.races.map((r) => {
        const other = board.find((m) => m.id === r.other),
          invited = r.start === null,
          ended = day >= r.start + 3;
        if (!other) return null;
        return (
          <section className="panel duel" key={r.id}>
            <div className="between">
              <span className="row">
                <Avatar m={other} />
                <bdi>{other.name}</bdi>
              </span>
              <small>
                {invited
                  ? r.incoming
                    ? "دعوت دریافتی"
                    : "منتظر پاسخ"
                  : ended
                    ? "پایان رقابت"
                    : "روز " + num(day - r.start + 1) + " از ۳"}
              </small>
            </div>
            {invited ? (
              <div className="row raceActions">
                {r.incoming && (
                  <button
                    disabled={busy}
                    className="primary"
                    onClick={() => run("race", { action: "accept", id: r.id })}
                  >
                    قبول دعوت
                  </button>
                )}
                <button
                  disabled={busy}
                  className="light"
                  onClick={() => run("race", { action: "cancel", id: r.id })}
                >
                  {r.incoming ? "رد دعوت" : "لغو دعوت"}
                </button>
              </div>
            ) : (
              <>
                <p>
                  {date(r.start)} تا {date(r.start + 2)} ·{" "}
                  {r.mine === r.theirs
                    ? "امتیاز برابر"
                    : r.mine > r.theirs
                      ? "امتیاز تو بیشتر است"
                      : "امتیاز هم‌گروهی بیشتر است"}
                </p>
                {[
                  [me, r.mine],
                  [other, r.theirs],
                ].map(([m, n]) => (
                  <div className="row raceScore" key={m.id}>
                    <span>
                      <bdi>{m.id === me.id ? "تو" : m.name}</bdi>
                    </span>
                    <progress value={n} max="300" />
                    <b>{num(n)}</b>
                  </div>
                ))}
                {ended && day <= r.start + 5 && (
                  <small>
                    گزارش‌های جبرانی هنوز می‌توانند نتیجه را تغییر دهند.
                  </small>
                )}
              </>
            )}
          </section>
        );
      })}
    </>
  );
}
function Room({ room, timer, show, data }) {
  return (
    <section className="panel focusRoom">
      <div className="roomSky">
        <Headphones size={36} />
        <h2>اینجا با هم درس می‌خوانیم</h2>
        <bdi dir="ltr">{clock(timer.left)}</bdi>
        <button className="primary" onClick={() => show("timer")}>
          <Timer size={18} />
          {timer.end
            ? "مدیریت تایمر"
            : timer.left
              ? "تنظیم و شروع تمرکز"
              : "افزودن زمان به گزارش"}
        </button>
      </div>
      <RoomToggle room={room} />
      <small>
        اشتراک نام و تصویر اختیاری است. با مکث یا پایان تمرکز، از اتاق خارج
        می‌شوی. اگر ارتباط قطع شود، نامت حداکثر ۷۰ ثانیه بعد حذف می‌شود.
      </small>
      <h3>{num(room.people.length)} نفر در حال تمرکز</h3>
      {!room.people.length && <p>هنوز کسی وارد اتاق نشده است.</p>}
      {room.people.map((m) => (
        <div className="row attendee" key={m.id}>
          <Avatar m={m} />
          <bdi>{m.name}</bdi>
          {m.id === data.me.id ? " (تو)" : ""}
          <small>در حال مطالعه</small>
        </div>
      ))}
    </section>
  );
}
export function Club({ tab, enter, ...props }) {
  const Body = {
    camp: Camp,
    shop: Shop,
    league: League,
    races: Races,
    room: Room,
  }[tab];
  return (
    <>
      <div className="clubNav">
        {tabs.map(([k, t, I]) => (
          <button key={k} aria-pressed={tab === k} onClick={() => enter(k)}>
            <I size={18} />
            {t}
          </button>
        ))}
      </div>
      <Body {...props} enter={enter} />
    </>
  );
}
