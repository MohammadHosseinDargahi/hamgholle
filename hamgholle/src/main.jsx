import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  Palette,
  LayoutDashboard,
  CalendarDays,
  Compass,
  Headphones,
  Library,
  MessageCircle,
  Layers3,
  BookOpenText,
  Map,
  Trophy,
  Medal,
  UsersRound,
  CircleHelp,
  LogOut,
  Timer,
  Bell,
  ChevronLeft,
  ChevronDown,
  Flag,
  Menu,
  Play,
  Pause,
  RotateCcw,
  Target,
  MountainSnow,
  Check,
  X,
  LogIn,
} from "lucide-react";
import {
  num,
  date,
  level,
  Brand,
  Avatar,
  Modal,
  Ranking,
  Chart,
  Art,
  deadlines,
} from "./common";
import { Admin, Auth, History, ReportForm } from "./panels";
import "@fontsource-variable/vazirmatn";
import "./style.css";
import {
  Personal,
  Visitor,
  Composer,
  Community,
  Review,
  CardForm,
  Daily,
} from "./community";
import { Club, CampLink, useFocus, RoomToggle, clock } from "./club";
import { Journey } from "./journey.jsx";
import { Planner, PlannerLink, Reminder, AdminStats } from "./planner";
import { Security, Notice, Manage, Device } from "./access";
import { Welcome, Appearance, useAppearance, Tour, Reward } from "./experience";
import "./themes.css";
const pages = {
  home: ["داشبورد", LayoutDashboard],
  planner: ["برنامهٔ من", CalendarDays],
  club: ["باشگاه", Compass],
  community: ["پاتوق گروه", MessageCircle],
  library: ["منابع", Library],
  review: ["مرور هوشمند", Layers3],
  history: ["گزارش‌های من", BookOpenText],
  trail: ["مسیر چالش", Map],
  rank: ["رتبه‌بندی", Trophy],
  badges: ["دستاوردها", Medal],
  admin: ["مدیریت گروه", UsersRound],
};
const titles = {
  appearance: "ظاهر برنامه",
  tour: "راهنمای شروع",
  profile: "حساب کاربری",
  security: "امنیت و بازیابی",
  compose: "تجربهٔ امروز",
  newCard: "کارت مرور جدید",
  timer: "تایمر تمرکز",
  bell: "یادآوری‌ها",
  help: "راهنمای هم‌قله",
  report: "ثبت گزارش امروز",
};
function Dashboard({ data, go, show, open, visit, enter }) {
  const { day, club, me, stats, board, reports } = data;
  const index = Math.min(club.days, day - club.start + 1),
    percent = Math.round((index * 100) / club.days),
    ended = day >= club.start + club.days;
  const today = reports.find((r) => r.day === day);
  const remaining = Math.max(0, me.goal - (today?.minutes || 0));
  const week = reports.filter(
    (r) => r.day > day - 7 && r.minutes >= me.goal,
  ).length;
  const rank = board.find((m) => m.id === me.id)?.rank;
  return (
    <>
      {!reports.length && !ended && (
        <Welcome key={me.id} id={me.id} show={show} />
      )}
      <section className="hero">
        <div className="intro">
          <div className="flag">
            <Flag size={17} fill="currentColor" />
            {ended
              ? "پایان چالش"
              : "روز " + num(index) + " از " + num(club.days)}
          </div>
          <h1>
            <bdi>{club.title}</bdi>
          </h1>
          <div className="row meter">
            <progress max={club.days} value={index} />
            <b>{num(percent)}٪</b>
          </div>
          <div className="row actions">
            {!ended && (
              <button className="primary" onClick={() => open(day)}>
                <BookOpenText size={20} />
                {today ? "ویرایش گزارش امروز" : "ثبت گزارش امروز"}
              </button>
            )}
            <button className="ghost" onClick={() => go("trail")}>
              مسیر چالش
              <ChevronLeft size={17} />
            </button>
          </div>
        </div>
      </section>
      <button className="quickTrip" onClick={() => go("trail")}>
        <Map size={19} />
        نقشهٔ صعود، تیم‌ها و گزارش هفته <ChevronLeft size={17} />
      </button>
      <div className="kpis">
        {[
          [
            "مطالعه امروز",
            num(today?.minutes || 0),
            "از " + num(me.goal) + " دقیقه",
            "history",
          ],
          ["زنجیره مطالعه", num(stats.streak), "روز پیاپی", "trail"],
          ["امتیاز من", num(stats.xp), "امتیاز", "badges"],
          [
            "رتبه من",
            rank ? num(rank) : "—",
            rank ? "از " + num(board.length) + " نفر" : "مخفی",
            "rank",
          ],
        ].map(([t, v, u, p], i) => (
          <button key={t} className={"panel kpi k" + i} onClick={() => go(p)}>
            <span className="artbg">
              <Art type={i} />
            </span>
            <span>
              <span className="kt">{t}</span>
              <span className="kv">
                <b>{v}</b> {u}
              </span>
            </span>
          </button>
        ))}
      </div>
      <PlannerLink {...{ data, go }} />
      <CampLink data={data} enter={enter} />
      <Daily {...{ data, show, go }} />
      <div className="lower">
        <Chart data={data} />
        <Ranking data={data} go={go} visit={visit} />
      </div>
      <div className="lower goals">
        <section className="panel">
          <h2>
            <Target size={20} /> {ended ? "جمع‌بندی چالش" : "هدف روزانه"}
          </h2>
          {ended ? (
            <p>
              در {num(stats.success)} روز به هدفت رسیدی. بهترین زنجیره‌ات{" "}
              {num(stats.best)} روز بود.
            </p>
          ) : today?.minutes === 0 ? (
            <p>امروز استراحت کن. زنجیره‌ات محفوظ است.</p>
          ) : remaining ? (
            <>
              <p>
                {num(remaining)} دقیقه تا هدف امروز باقی مانده. در هفت روز اخیر{" "}
                {num(week)} بار به هدف رسیدی.
              </p>
              <button className="link" onClick={() => show("timer")}>
                <Timer size={17} />
                شروع جلسهٔ تمرکز
              </button>
            </>
          ) : (
            <p>
              هدف امروز را کامل کردی و ۱۰۰ امتیاز گرفتی. به خودت فرصت استراحت
              بده.
            </p>
          )}
        </section>
        <section className="panel">
          <h2>
            <MessageCircle size={20} /> تازه در پاتوق
          </h2>
          {data.stories.length ? (
            <>
              <p className="teaser">
                <bdi>{data.stories[0].person.name}</bdi> ·{" "}
                <bdi>{data.stories[0].body || data.stories[0].title}</bdi>
              </p>
              <button className="link" onClick={() => go("community")}>
                دیدن گفت‌وگو <ChevronLeft size={15} />
              </button>
            </>
          ) : (
            <p>هنوز کسی تجربه‌ای منتشر نکرده است.</p>
          )}
        </section>
      </div>
    </>
  );
}
function Help() {
  return (
    <div className="help">
      <h3>گزارش روزانه</h3>
      <p>
        {deadlines} کل زمان مطالعهٔ روز را ثبت کن. تا پایان روز می‌توانی گزارش را
        ویرایش کنی.
      </p>
      <h3>امتیاز و سطح</h3>
      <p>
        هر روز مطالعه ۱۰ امتیاز دارد. تا ۷۰ امتیاز متناسب با درصد انجام هدف و ۲۰
        امتیاز برای تکمیل آن می‌گیری. هر ۵۰۰ امتیاز یک سطح است. رتبه‌های برابر
        مشترک‌اند.
      </p>
      <h3>زنجیره و استراحت</h3>
      <p>
        حداقل ۱۰ دقیقه مطالعه زنجیره را یک روز بلندتر می‌کند. دو روز مرخصی داری
        که زنجیره را بدون امتیاز حفظ می‌کنند. دو ژتون هم برای ثبت گزارشِ جاافتاده
        در سه روز قبل داری.
      </p>
      <h3>گروه و پاداش‌ها</h3>
      <p>
        روزانه یک تجربه با یک منبع اختیاری می‌توانی منتشر کنی. دلگرمی و پاسخ
        امتیاز رتبه‌بندی را تغییر نمی‌دهند. با مطالعه، معرفی منبع و مرور
        کارت‌ها، قاب‌های پروفایلت باز می‌شوند. مدیر می‌تواند نوشته و پاسخ
        نامناسب را حذف کند.
      </p>
      <h3>باشگاه</h3>
      <p>
        هر روز با ۱۰ دقیقه مطالعه ۵ سکه می‌گیری و رسیدن به هدف ۵ سکهٔ دیگر دارد.
        سکه‌های روز پس از ساعت ۳ بامداد به کیف اضافه می‌شوند. خریدها فقط ظاهر
        فندق را تغییر می‌دهند. لیگ از شنبه تا جمعه است و رقابت سه‌روزه با رضایت
        هر دو نفر شروع می‌شود.
      </p>
      <h3>مسیر چالش</h3>
      <p>
        با حداقل ۱۰ دقیقه مطالعه در هر روز روی نقشه یک قدم جلو می‌روی. برای
        رسیدن به قله کافی است در ۸۰ درصد روزهای چالش از زمان عضویتت مطالعه کنی.
        در تیم‌های شش‌نفره از روز پیوستن، قدم‌هایت در مجموع هفتگی تیم حساب
        می‌شوند. عضویت مستقل از رتبه‌بندی است.
      </p>
      <h3>برنامهٔ من</h3>
      <p>
        برای خودت جلسه بساز و بعد از مطالعه ساعت واقعی و میزان تمرکزت را ثبت کن.
        گزارش روزانه جداست تا تکراری حساب نشود. مربی با قواعد ساده روی داده‌های
        خودت پیشنهاد می‌دهد. در هر پنج روز مطالعهٔ حداقل ده دقیقه‌ای، یک صندوق ۱۵
        سکه‌ای باز می‌شود.
      </p>
      <h3>حریم خصوصی</h3>
      <p>
        گزارش‌ها و یادداشت‌ها فقط در حساب خودت نمایش داده می‌شوند. مدیر گروه
        وضعیت گزارش امروزت را می‌بیند. از حساب کاربری می‌توانی رتبه‌ات را مخفی
        کنی. تجربه‌ها و پاسخ‌ها با نام و عکس در گروه دیده می‌شوند.
      </p>
      <small>
        تصویرهای کاربری از DiceBear Adventurer، اثر Lisa Wischofsky با مجوز CC
        BY 4.0
      </small>
    </div>
  );
}
function App() {
  const [data, set] = useState(null),
    [page, change] = useState("home"),
    [modal, show] = useState(""),
    [menu, toggle] = useState(false),
    [error, err] = useState(""),
    [busy, wait] = useState(false),
    [toast, say] = useState(""),
    [auth, screen] = useState(location.hash.startsWith("#join=") ? "join" : ""),
    [entry, edit] = useState({}),
    [read, seen] = useState(false);
  const appearance = useAppearance();
  const [prize, celebrate] = useState(0);
  const [person, inspect] = useState(null);
  function visit(p) {
    inspect(p);
    show("visitor");
  }
  const [timer, time] = useState({ length: 25, left: 1500, end: 0 });
  const [tab, selectTab] = useState("camp");
  function enter(t) {
    selectTab(t);
    go("club");
  }
  const room = useFocus(
    data?.me,
    timer,
    modal === "timer" || (page === "club" && tab === "room"),
    data?.play?.room,
  );
  const timerActive =
    timer.end || !timer.left || timer.left !== timer.length * 60;
  const live = useRef(false);
  useEffect(() => {
    if (!timer.end) return;
    function tick() {
      const left = Math.max(0, Math.ceil((timer.end - Date.now()) / 1000));
      time((t) => ({ ...t, left, end: left ? t.end : 0 }));
      if (!left) show((m) => m || "timer");
    }
    tick();
    const id = setInterval(tick, 500);
    return () => clearInterval(id);
  }, [timer.end]);
  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => say(""), 3200);
      return () => clearTimeout(t);
    }
  }, [toast]);
  function go(p) {
    if (
      [
        "community",
        "library",
        "review",
        "rank",
        "club",
        "trail",
        "planner",
        "badges",
      ].includes(p) &&
      !live.current
    )
      run("state", null, true);
    change(p);
    show("");
    toggle(false);
    err("");
    window.scrollTo(0, 0);
  }
  function close() {
    show("");
    err("");
  }
  async function run(action, b, quiet = false) {
    if (live.current) return false;
    live.current = true;
    if (!quiet) {
      err("");
      wait(true);
    }
    try {
      const response = await fetch(
        "/api/" + action,
        b
          ? {
              method: "POST",
              headers: { "Content-Type": "application/json", "X-HQ": "1" },
              body: JSON.stringify({ ...b, asMember: data?.me?.id }),
            }
          : {},
      );
      const next = await response.json();
      if (!response.ok) {
        if (response.status === 409) {
          location.reload();
          return false;
        }
        if (response.status === 401) {
          set({ preview: data?.preview });
          go("home");
        }
        throw Error(next.error);
      }
      if (
        action === "state" &&
        !data &&
        !next.me &&
        next.preview &&
        !auth &&
        !sessionStorage.signedOut
      ) {
        live.current = false;
        return run("demo", {});
      }
      if (quiet && data?.me?.id !== next.me?.id) {
        location.reload();
        return;
      }
      const recoveryKey = next.recoveryKey;
      delete next.recoveryKey;
      set(next);
      if (["register", "demo", "login", "recover", "logout"].includes(action)) {
        if (action === "logout") sessionStorage.signedOut = "1";
        else sessionStorage.removeItem("signedOut");
        history.replaceState(null, "", location.pathname);
        screen("");
        go("home");
        seen(false);
        reset(25);
      }
      if (action === "recover") say("رمز تغییر کرد. یک کد بازیابی تازه بساز.");
      if (action === "security" && b.action !== "key")
        say(
          b.action === "others"
            ? "نشست‌های دیگر بسته شدند."
            : "رمز تغییر کرد. کد بازیابی تازه بساز.",
        );
      if (action === "alerts")
        say(
          b.action === "disable" ? "اعلان قطع شد." : "تنظیمات اعلان ذخیره شد.",
        );
      if (action === "policy") say("تنظیمات چالش ذخیره شد.");
      if (
        action === "claim" ||
        (action === "report" && next.stats.xp > data.stats.xp)
      )
        celebrate((v) => v + 1);
      if (action === "claim") say("صندوق باز شد و ۱۵ سکه گرفتی!");
      if (action === "plan")
        say(
          b.action === "finish"
            ? "ارزیابی ذخیره شد."
            : b.action === "delete"
              ? "جلسه حذف شد."
              : "برنامه ذخیره شد.",
        );
      if (action === "report") {
        const xp = next.stats.xp - data.stats.xp;
        if (entry.fromTimer) reset(timer.length);
        const bonus =
          level(next.stats.xp) > level(data.stats.xp)
            ? "به سطح " + num(level(next.stats.xp)) + " رسیدی!"
            : !data.stats.studied && next.stats.studied
              ? "نشان قدم اول را گرفتی!"
              : xp > 0
                ? num(xp) + " امتیاز گرفتی!"
                : "";
        say("گزارش ذخیره شد" + (bonus ? " · " + bonus : ""));
        close();
      }
      if (action === "circle")
        say(
          {
            create: "تیم ساخته شد.",
            join: "به تیم پیوستی!",
            leave: "از تیم خارج شدی.",
            remove: "تیم حذف شد.",
          }[b.action],
        );
      if (action === "equip")
        say(
          b.buy
            ? "خرید انجام شد و ظاهر فندق تغییر کرد."
            : "ظاهر فندق تغییر کرد.",
        );
      if (action === "race")
        say(
          b.action === "invite"
            ? "دعوت فرستاده شد."
            : b.action === "accept"
              ? "رقابت شروع شد!"
              : "دعوت بسته شد.",
        );
      if (action === "story") {
        go("community");
        say("تجربه در گروه منتشر شد");
      }
      if (action === "card") {
        go("review");
        say("کارت آمادهٔ مرور است");
      }
      if (action === "respond" && b.key === "saved")
        say(b.value ? "به ذخیره‌های من اضافه شد" : "از ذخیره‌ها حذف شد");
      if (action === "review") say("مرور ثبت شد");
      if (action === "remove-story") say("تجربه حذف شد");
      if (
        data?.me &&
        next.me &&
        data.me.id === next.me.id &&
        next.me.available?.some((a, i) => a && !data.me.available?.[i])
      )
        say("یک قاب تازه در پروفایل باز شد!");
      if (action === "profile") {
        say("حساب به‌روز شد");
        close();
      }
      if (action === "invite") say("کد دعوت ساخته شد");
      if (action === "revoke") say("دعوت لغو شد");
      return recoveryKey || true;
    } catch (e) {
      if (!quiet)
        err(
          e instanceof TypeError
            ? "اتصال به سرور برقرار نشد. دوباره تلاش کن."
            : e.message,
        );
      return false;
    } finally {
      live.current = false;
      wait(false);
    }
  }
  useEffect(() => {
    run("state");
  }, []);
  useEffect(() => {
    if (!data?.me || modal || auth || page === "admin") return;
    const id = setInterval(() => {
      if (!document.hidden) run("state", null, true);
    }, 60000);
    return () => clearInterval(id);
  }, [data, modal, auth, page]);
  function reset(n) {
    time({ length: n, left: n * 60, end: 0 });
  }
  function open(day, initial, fromTimer) {
    err("");
    edit({ day, initial, fromTimer });
    show("report");
  }
  if (!data)
    return (
      <div className="splash">
        <Brand />
        {error ? (
          <button className="link" onClick={() => run("state")}>
            {error}
          </button>
        ) : (
          "در حال آماده‌سازی…"
        )}
      </div>
    );
  const { me, club, stats, day, preview, reports } = data;
  if (!me || auth)
    return (
      <Auth
        key={auth}
        {...{
          run,
          error,
          busy,
          preview,
          clear: () => err(""),
          initial: auth,
          back: me
            ? () => {
                screen("");
                err("");
                history.replaceState(null, "", location.pathname);
              }
            : null,
        }}
      />
    );
  const today = reports.find((r) => r.day === day);
  const ended = day >= club.start + club.days;
  const timerText = clock(timer.left);
  const demo = !!club.demo && preview;
  const waiting = data.play.races.filter(
    (r) => r.start === null && r.incoming,
  ).length;
  return (
    <div className="shell">
      {menu && (
        <button
          className="shade"
          aria-label="بستن منو"
          onClick={() => toggle(false)}
        />
      )}
      <aside className={menu ? "opened" : ""}>
        <Brand />
        <nav>
          {Object.entries(pages)
            .filter(([p]) => p !== "admin" || me.admin)
            .map(([key, [label, Icon]]) => (
              <button
                key={key}
                onClick={() => (key === "club" ? enter("camp") : go(key))}
                className={page === key ? "active" : ""}
              >
                <Icon />
                {label}
              </button>
            ))}
        </nav>
        <div className="sidebase">
          <button
            className="compactTheme"
            onClick={() => {
              toggle(false);
              show("appearance");
            }}
          >
            <Palette />
            ظاهر برنامه
          </button>
          <section className="lv">
            <div className="row">
              <div className="gem">
                <MountainSnow size={23} />
              </div>
              <div>
                <b>سطح {num(level(stats.xp))}</b>
                <small>{num(500 - (stats.xp % 500))} امتیاز تا سطح بعد</small>
              </div>
            </div>
            <progress max="500" value={stats.xp % 500} />
          </section>
          <button
            onClick={() => {
              show("help");
              toggle(false);
            }}
          >
            <CircleHelp />
            راهنما و قوانین
          </button>
          {demo ? (
            <button
              onClick={() => {
                screen("join");
                toggle(false);
              }}
            >
              <LogIn />
              ورود یا ثبت‌نام
            </button>
          ) : (
            <button onClick={() => run("logout", {})}>
              <LogOut />
              خروج از حساب
            </button>
          )}
          {demo && <span className="demotag">نسخه آزمایشی</span>}
        </div>
      </aside>
      <main>
        <header className="between">
          <div className="row">
            <button
              aria-label="منو"
              className="icon mobile"
              onClick={() => toggle(true)}
            >
              <Menu />
            </button>
            <div>
              <h2>
                {page === "home" ? (
                  <>
                    سلام، <bdi>{me.name.split(" ")[0]}</bdi>!{" "}
                    <span className="wave">👋</span>
                  </>
                ) : (
                  pages[page][0]
                )}
              </h2>
              <div className="date">
                {date(day, { weekday: "long" })}، {date(day)}{" "}
                {date(day, { year: "numeric" })}
              </div>
            </div>
          </div>
          <div className="row tools">
            <button
              className="icon largeTheme"
              aria-label="ظاهر برنامه"
              title="ظاهر برنامه"
              onClick={() => show("appearance")}
            >
              <Palette size={21} />
            </button>
            <button
              aria-label={timerActive ? "تایمر فعال" : "تایمر تمرکز"}
              className="focus"
              onClick={() => show("timer")}
            >
              <Timer size={20} />
              <span
                dir={timerActive ? "ltr" : "rtl"}
                className={timerActive ? "" : "desktop"}
              >
                {timerActive ? timerText : "تایمر تمرکز"}
              </span>
            </button>
            <button
              className="icon bell"
              aria-label="یادآوری‌ها"
              onClick={() => {
                show("bell");
                seen(true);
              }}
            >
              <Bell size={21} />
              {((!read && !ended) || waiting > 0) && <i />}
            </button>
            <button
              aria-label="حساب کاربری"
              className="profile"
              onClick={() => show("profile")}
            >
              <Avatar m={me} size={44} />
              <ChevronDown className="desktop" size={17} />
            </button>
          </div>
        </header>
        <Reminder {...{ data, go }} />
        {error && !modal && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div className="stack">
          {page === "home" ? (
            <>
              <Notice {...{ data, show }} />
              <Dashboard {...{ data, go, show, open, visit, enter }} />
            </>
          ) : page === "planner" ? (
            <Planner
              {...{ data, run, busy, enter, open, error }}
              clear={() => err("")}
            />
          ) : page === "club" ? (
            <Club
              {...{
                data,
                go,
                open,
                visit,
                show,
                tab,
                enter,
                run,
                busy,
                timer,
                room,
              }}
            />
          ) : page === "community" || page === "library" ? (
            <Community
              key={page}
              {...{ data, run, busy, visit, show, go }}
              library={page === "library"}
            />
          ) : page === "review" ? (
            <Review {...{ data, run, busy, show }} />
          ) : page === "rank" ? (
            <Ranking data={data} full visit={visit} />
          ) : page === "badges" || page === "trail" ? (
            <Journey
              key={page}
              {...{ data, open, show, run, busy }}
              initial={page === "badges" ? 2 : 0}
            />
          ) : page === "admin" && me.admin ? (
            <>
              <AdminStats data={data} />
              <Manage {...{ data, busy, run }} />
              <Admin {...{ data, busy, run }} />
            </>
          ) : (
            <History
              key={page}
              data={data}
              open={open}
              trail={page === "trail"}
            />
          )}
        </div>
        {demo && (
          <footer>
            داده‌های آزمایشی ·{" "}
            <button className="link" onClick={() => screen("join")}>
              ثبت‌نام با دعوت
            </button>{" "}
            ·{" "}
            <a href="/hamgholle.zip" download>
              دانلود پروژه
            </a>
          </footer>
        )}
      </main>
      <div className="mobileDock" aria-label="دسترسی سریع">
        <button
          aria-label="خانه"
          aria-current={page === "home" ? "page" : undefined}
          onClick={() => go("home")}
        >
          <LayoutDashboard />
          خانه
        </button>
        <button
          aria-label="باشگاه من"
          aria-current={page === "club" && tab !== "room" ? "page" : undefined}
          onClick={() => enter("camp")}
        >
          <Compass />
          باشگاه
        </button>
        <button
          aria-label="تمرکز گروهی"
          aria-current={page === "club" && tab === "room" ? "page" : undefined}
          onClick={() => enter("room")}
        >
          <Headphones />
          تمرکز
        </button>
        <button
          aria-label="پاتوق من"
          aria-current={page === "community" ? "page" : undefined}
          onClick={() => go("community")}
        >
          <MessageCircle />
          پاتوق
        </button>
        <button aria-label="بیشتر" onClick={() => toggle(true)}>
          <Menu />
          بیشتر
        </button>
      </div>
      {modal === "visitor" ? (
        <Visitor person={person} data={data} close={close} />
      ) : (
        modal && (
          <Modal
            close={close}
            title={
              modal === "report"
                ? entry.day !== day
                  ? "جبران گزارش"
                  : today
                    ? "ویرایش گزارش امروز"
                    : titles.report
                : titles[modal]
            }
          >
            {modal === "tour" ? (
              <Tour {...{ go, open, day, ended }} />
            ) : modal === "appearance" ? (
              <Appearance {...appearance} show={show} />
            ) : modal === "help" ? (
              <Help />
            ) : modal === "compose" ? (
              <Composer {...{ data, busy, run }} />
            ) : modal === "newCard" ? (
              <CardForm {...{ busy, run }} />
            ) : modal === "security" ? (
              <Security {...{ data, run, busy }} clear={() => err("")} />
            ) : modal === "profile" ? (
              <>
                <button
                  className="light wide"
                  onClick={() => {
                    err("");
                    show("security");
                  }}
                >
                  امنیت و بازیابی حساب <ChevronLeft size={17} />
                </button>
                <Personal {...{ data, busy, run }} />
                <button className="link wide" onClick={() => run("logout", {})}>
                  <LogOut size={17} />
                  خروج از حساب
                </button>
              </>
            ) : modal === "report" ? (
              <ReportForm {...{ data, busy, run, ...entry }} />
            ) : modal === "bell" ? (
              <div className="help">
                <h3>
                  {ended
                    ? "چالش تمام شده"
                    : today
                      ? "گزارش امروزت ثبت شده"
                      : "گزارش امروزت را ثبت کن"}
                </h3>
                <p>{deadlines}</p>
                <button className="link" onClick={() => go("planner")}>
                  برنامه و یادآوری جلسه‌ها <ChevronLeft size={16} />
                </button>
                {waiting > 0 && (
                  <button className="link" onClick={() => enter("races")}>
                    {num(waiting)} دعوت رقابت دونفره داری <ChevronLeft />
                  </button>
                )}
                <Device {...{ data, run, busy, go }} />
                <h3>تا سطح بعد</h3>
                <p>
                  {num(500 - (stats.xp % 500))} امتیاز دیگر تا سطح{" "}
                  {num(level(stats.xp) + 1)} باقی مانده است.
                </p>
                <button className="link" onClick={() => go("trail")}>
                  دیدن مسیر و روزهای جبرانی <ChevronLeft />
                </button>
              </div>
            ) : (
              <div className="timer">
                <div className="switch">
                  {[15, 25, 45, 60].map((n) => (
                    <button
                      key={n}
                      disabled={!!timer.end}
                      className={timer.length === n ? "sel" : ""}
                      onClick={() => reset(n)}
                    >
                      {num(n)} دقیقه
                    </button>
                  ))}
                </div>
                <strong dir="ltr">{timerText}</strong>
                <RoomToggle room={room} />
                <p>
                  {timer.left
                    ? "تا پایان جلسه این صفحه را باز نگه دار."
                    : "جلسه تمام شد. خسته نباشی!"}
                </p>
                <div className="row">
                  <button
                    className="light"
                    aria-label="شروع مجدد"
                    onClick={() => reset(timer.length)}
                  >
                    <RotateCcw size={21} />
                  </button>
                  {timer.left ? (
                    <button
                      className="primary"
                      onClick={() =>
                        time({
                          ...timer,
                          end: timer.end ? 0 : Date.now() + timer.left * 1000,
                        })
                      }
                    >
                      {timer.end ? (
                        <>
                          <Pause />
                          مکث
                        </>
                      ) : (
                        <>
                          <Play />
                          شروع تمرکز
                        </>
                      )}
                    </button>
                  ) : (
                    !ended && (
                      <button
                        className="primary"
                        onClick={() =>
                          open(day, (today?.minutes || 0) + timer.length, true)
                        }
                      >
                        افزودن به گزارش
                      </button>
                    )
                  )}
                </div>
              </div>
            )}
            {error && (
              <p role="alert" className="error">
                {error}
              </p>
            )}
          </Modal>
        )
      )}
      {prize > 0 && <Reward key={prize} />}
      {toast && (
        <div role="status" className="toast">
          <Check size={19} />
          {toast}
        </div>
      )}
    </div>
  );
}
createRoot(document.getElementById("root")).render(<App />);
