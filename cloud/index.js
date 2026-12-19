import { DurableObject } from "cloudflare:workers";
import { init } from "./model.js";
import { api } from "./server.js";
function database(storage) {
  const sql = storage.sql;
  const exec = (q, ...args) =>
    sql.exec(
      q,
      ...args.map((x) =>
        ArrayBuffer.isView(x)
          ? x.buffer.slice(x.byteOffset, x.byteOffset + x.byteLength)
          : x,
      ),
    );
  return {
    transaction: (fn) => storage.transactionSync(fn),
    exec: (q) => exec(q).toArray(),
    prepare(q) {
      return {
        all: (...args) => exec(q, ...args).toArray(),
        get: (...args) => exec(q, ...args).toArray()[0],
        run(...args) {
          const addsId =
            /^\s*insert into (members|clubs|circles|stories)\b/i.test(q);
          const result = exec(q + (addsId ? " RETURNING id" : ""), ...args);
          const [row] = result.toArray();
          return { changes: result.rowsWritten, lastInsertRowid: row?.id };
        },
      };
    },
  };
}
export class StudyHub extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    const db = database(ctx.storage);
    db.transaction(() => {
      init(db);
      if (
        !db.prepare("SELECT 1 FROM clubs LIMIT 1").get() &&
        /^[0-9a-f]{64}$/.test(env.OWNER_HASH)
      ) {
        // Only a digest reaches Cloudflare. Invalidate obsolete bootstrap invitations.
        db.prepare(
          "DELETE FROM invitations WHERE club IS NULL AND code<>?",
        ).run(env.OWNER_HASH);
        db.prepare(
          "INSERT OR IGNORE INTO invitations(code,club,label,expires) VALUES(?,NULL,?,?)",
        ).run(env.OWNER_HASH, "مدیر نخست", Number(env.OWNER_EXPIRY));
      }
    });
    this.handler = api(db);
  }
  fetch(request) {
    return this.handler(request);
  }
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (
      url.protocol !== "https:" &&
      !["127.0.0.1", "localhost"].includes(url.hostname)
    ) {
      url.protocol = "https:";
      return Response.redirect(url, 308);
    }
    if (url.pathname.startsWith("/api/")) {
      if (
        request.method !== "GET" &&
        request.headers.has("Origin") &&
        request.headers.get("Origin") !== url.origin
      )
        return Response.json(
          { error: "نشانی درخواست نامعتبر است." },
          { status: 403 },
        );
      return env.HUB.getByName("study-group").fetch(request);
    }
    return env.ASSETS.fetch(request);
  },
};
