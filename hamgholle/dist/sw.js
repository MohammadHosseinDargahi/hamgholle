const cacheName = "hamgholle-offline-1";
self.addEventListener("install", (e) =>
  e.waitUntil(
    caches
      .open(cacheName)
      .then((c) => c.addAll(["/offline.html", "/icon192.png"]))
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  const r = e.request,
    url = new URL(r.url);
  if (
    url.origin !== self.location.origin ||
    r.method !== "GET" ||
    url.pathname.startsWith("/api/")
  )
    return;
  if (r.mode === "navigate")
    e.respondWith(fetch(r).catch(() => caches.match("/offline.html")));
  else if (url.pathname === "/icon192.png")
    e.respondWith(caches.match("/icon192.png").then((hit) => hit || fetch(r)));
});
self.addEventListener("push", (event) => {
  const report = event.data?.json()?.kind === "daily";
  event.waitUntil(
    self.registration.showNotification("هم‌قله", {
      body: report
        ? "یادت باشد گزارش امروزت را ثبت کنی."
        : "زمان یک جلسهٔ مطالعه رسیده است.",
      icon: "/icon192.png",
      tag: report ? "report" : "session",
      dir: "rtl",
      lang: "fa",
    }),
  );
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((list) => {
        const existing = list.find(
          (c) => new URL(c.url).origin === self.location.origin,
        );
        return existing ? existing.focus() : self.clients.openWindow("/");
      }),
  );
});
