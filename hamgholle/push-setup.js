import { mkdirSync, writeFileSync } from "node:fs";
import webpush from "web-push";
const mail = process.argv[2];
if (!/^[A-Za-z0-9._+-]+@[A-Za-z0-9.-]+\.[a-zA-Z]{2,}$/.test(mail || "")) {
  console.error("یک ایمیل معتبر برای تماس با مدیر سرویس وارد کنید.");
  process.exit(1);
}
const { publicKey, privateKey } = webpush.generateVAPIDKeys();
mkdirSync("data", { recursive: true, mode: 0o700 });
writeFileSync(
  "data/push.env",
  [
    "VAPID_PUBLIC_KEY=" + publicKey,
    "VAPID_PRIVATE_KEY=" + privateKey,
    "VAPID_SUBJECT=mailto:" + mail,
    "",
  ].join("\n"),
  { flag: "wx", mode: 0o600 },
);
console.log("تنظیمات ساخته شد. فایل data/push.env را خصوصی نگه دارید.");
