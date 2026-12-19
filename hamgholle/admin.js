import { open, invite } from "./model.js";
const db = open();
console.log("کد یک‌بارمصرف ساخت گروه، معتبر تا ۷ روز");
console.log(invite(db, null, "مدیر"));
db.close();
