import { saturday } from "./rules.js";
export const stops = [
  ["پای کوه", 89, 83],
  ["جنگل کاج", 70.5, 68],
  ["چشمه", 53, 81],
  ["دشت آفتاب", 38, 56],
  ["پناهگاه", 20, 66],
  ["قلهٔ سپید", 12, 28],
];
export function trailDays(available) {
  const top = Math.ceil(available * 0.8);
  return stops.map((_, i) => Math.ceil((i * top) / (stops.length - 1)));
}
export function weekly(data, offset = 0) {
  const { day, me, club, reports } = data;
  const last = Math.min(day, club.start + club.days - 1);
  const max = (saturday(last) - saturday(me.joined)) / 7;
  const index = Math.min(Math.max(0, offset), max);
  const start = saturday(last) - index * 7;
  const values = Array.from({ length: 7 }, (_, i) =>
    i + start < me.joined || i + start > last
      ? null
      : (reports.find((r) => r.day === i + start)?.minutes ?? 0),
  );
  const minutes = values.reduce((s, m) => s + (m || 0), 0);
  const peak = Math.max(...values);
  const best = peak ? values.indexOf(peak) : null;
  const active = values.filter((m) => m > 0).length;
  const hits = values.filter((m) => m >= me.goal).length;
  return { values, minutes, active, hits, best, start, max, index };
}
export function gems({ reports, me, cards }) {
  const wins = new Map();
  let run = 0,
    top = 0,
    prev;
  for (const { day, minutes } of reports) {
    if (minutes >= me.goal) {
      const week = saturday(day);
      wins.set(week, (wins.get(week) || 0) + 1);
    }
    run = minutes >= 10 ? (prev === day - 1 ? run + 1 : 1) : 0;
    top = Math.max(top, run);
    prev = day;
  }
  return [
    Math.max(0, ...wins.values()),
    top,
    cards.filter((c) => c.reviewed != null).length,
  ];
}
