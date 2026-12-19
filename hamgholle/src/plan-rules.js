export const slots = ["صبح", "بعدازظهر", "عصر", "شب"];
export const studyMinute = (n) => (n < 180 ? n + 1440 : n);
export const stamp = (day, start) => (day * 1440 + start - 210) * 60000; // Tehran UTC+03:30
export function clockAt(ms = Date.now()) {
  const t = new Date(ms + 210 * 60000);
  return studyMinute(t.getUTCHours() * 60 + t.getUTCMinutes());
}
export function upcoming(plans, now) {
  return plans.filter(
    (p) =>
      !p.rating &&
      p.lead >= 0 &&
      now >= stamp(p.day, p.start - p.lead) &&
      now < stamp(p.day, p.start + p.length),
  );
}
export function analyze({ plans, reports, day, me, club }) {
  const last = Math.min(day, club.start + club.days - 1);
  const rated = plans.filter(
    (p) => p.rating && p.day > last - 28 && p.day <= last,
  );
  const bins = slots.map((label, i) => {
    const list = rated.filter(
      (p) =>
        p.actual < [720, 1020, 1260, 1620][i] &&
        p.actual >= [180, 720, 1020, 1260][i],
    );
    return {
      label,
      count: list.length,
      avg: list.length
        ? Math.round(
            (10 * list.reduce((s, p) => s + p.rating, 0)) / list.length,
          ) / 10
        : 0,
    };
  });
  const reliable = bins
    .filter((b) => b.count >= 3)
    .sort((a, b) => b.avg - a.avg);
  const best =
    reliable.length >= 2 && reliable[0].avg > reliable[1].avg
      ? reliable[0]
      : null;
  const past = reports.filter((r) => r.day >= last - 7 && r.day < last);
  const active = past.filter((r) => r.minutes >= 10).length;
  const hits = past.filter((r) => r.minutes >= me.goal).length;
  const elapsed = Math.min(7, Math.max(0, last - me.joined));
  const remaining = Math.max(
    0,
    me.goal - (reports.find((r) => r.day === last)?.minutes || 0),
  );
  const rest = reports.some((r) => r.day === last && r.minutes === 0);
  return {
    bins,
    best,
    ready: reliable.length >= 2,
    active,
    hits,
    elapsed,
    remaining,
    rest,
  };
}
export function calendarFile(plan, now = Date.now()) {
  const iso = (ms) =>
    new Date(ms).toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
  const start = stamp(plan.day, plan.start);
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Hamgholle//Study Planner//FA",
    "BEGIN:VEVENT",
    "UID:study-" + plan.id + "-" + plan.day + "@hamgholle.local",
    "DTSTAMP:" + iso(now),
    "DTSTART:" + iso(start),
    "DTEND:" + iso(start + plan.length * 60000),
    "SUMMARY:هم‌قله | جلسهٔ مطالعه",
  ];
  if (plan.lead >= 0)
    lines.push(
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      "DESCRIPTION:زمان مطالعه",
      "TRIGGER:-PT" + plan.lead + "M",
      "END:VALARM",
    );
  return lines.concat("END:VEVENT", "END:VCALENDAR", "").join("\r\n");
}
