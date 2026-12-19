// Shared presentation rules. Purchases, balances and scores are always verified on the server.
export const catalog = [
  {
    id: "teal",
    title: "شال فیروزه‌ای",
    price: 30,
    group: "scarf",
    color: "#09a491",
  },
  {
    id: "berry",
    title: "شال اناری",
    price: 40,
    group: "scarf",
    color: "#d63966",
  },
  { id: "glasses", title: "عینک گرد", price: 45, group: "wear" },
  { id: "crown", title: "تاج کوهستان", price: 80, group: "wear" },
  { id: "night", title: "شب پرستاره", price: 70, group: "sky" },
  { id: "sunset", title: "غروب قله", price: 55, group: "sky" },
];
export const leagues = [
  ["برنز", 0],
  ["نقره", 150],
  ["طلا", 300],
  ["الماس", 500],
];
export const tier = (points) =>
  leagues.findLastIndex(([, minimum]) => points >= minimum);
export const growth = [
  ["تازه‌وارد", 0],
  ["کاوشگر", 3],
  ["راه‌بلد", 7],
  ["کوه‌نورد", 14],
  ["قله‌نشین", 30],
];
export const stage = (days) =>
  growth.findLastIndex(([, minimum]) => days >= minimum);
export const saturday = (day) => day - ((day + 5) % 7);
export function quest(reports, goal, day) {
  const prior = reports.filter(
    (r) => r.day >= day - 7 && r.day < day && r.minutes > 0,
  );
  // Cap each day to avoid pushing the learner to match an unusually long session.
  const avg =
    prior.reduce((sum, r) => sum + Math.min(goal, r.minutes), 0) /
    Math.max(1, prior.length);
  const target = prior.length ? Math.ceil(avg / 5) * 5 : Math.min(20, goal);
  return {
    days: prior.length,
    target: Math.min(goal, Math.max(10, target)),
    avg: Math.round(avg),
  };
}

export const dayPoints = (minutes, goal) =>
  minutes > 0
    ? 10 +
      Math.floor((Math.min(minutes, goal) * 70) / goal) +
      (minutes >= goal ? 20 : 0)
    : 0;
