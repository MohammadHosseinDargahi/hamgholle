import test from "node:test";
import assert from "node:assert/strict";
import { open, today, atomic, demo, state, report } from "../model.js";
import { social, photo, profile } from "../community.js";
function context(t) {
  const db = open(":memory:");
  t.after(() => db.close());
  const first = demo(db),
    outside = demo(db);
  const member = (id) => db.prepare("SELECT * FROM members WHERE id=?").get(id);
  const [a, b, c, d] = [first, first + 1, first + 2, outside].map(member);
  const write = (member, action, body, day) =>
    atomic(db, () => social(db, member, "/api/" + action, body, day));
  const read = (m) => state(db, m);
  return { db, a, b, c, d, write, read };
}
test("Separate private notes, photos and shared data, removal and access control", (t) => {
  const { db, a, b, c, d, write, read } = context(t);
  const day = today();
  report(db, a, {
    day,
    minutes: 20,
    note: "private-notes-1",
    subject: "hidden-topic",
  });
  const picture = Buffer.alloc(160 * 160 * 3, 140).toString("base64");
  assert.throws(() => profile(db, a, { picture: "not a photo" }));
  assert.throws(() => profile(db, a, { frame: 3 }));
  profile(db, a, { picture, bio: "group-bio-1", frame: 1 });
  const version = read(a).me.version;
  assert.equal(
    Buffer.from(photo(db, b, a.id, version))
      .slice(1, 4)
      .toString(),
    "PNG",
  );
  assert.throws(() => photo(db, d, a.id, version));
  write(a, "story", {
    body: "shared-entry-1",
    day,
    kind: "کتاب",
    title: "shared-book-1",
  });
  const post = read(b).stories.find((s) => s.author === a.id);
  assert.equal(post.person.bio, "group-bio-1");
  assert.ok(!JSON.stringify(read(b)).includes("private-notes-1"));
  assert.ok(!JSON.stringify(read(b)).includes("hidden-topic"));
  assert.ok(!JSON.stringify(read(d)).includes("shared-entry-1"));
  const id = post.id;
  assert.throws(() => write(c, "remove-story", { id }));
  for (const [action, body] of [
    ["remove-story", {}],
    ["respond", { key: "heart", value: true }],
    ["reply", { body: "out" }],
  ])
    assert.throws(() => write(d, action, { id, ...body }));
  write(b, "respond", { id, key: "saved", value: true });
  write(b, "respond", { id, key: "heart", value: true });
  write(b, "respond", { id, key: "heart", value: true });
  assert.equal(read(b).stories.find((s) => s.id === id).saved, 1);
  assert.equal(read(a).stories.find((s) => s.id === id).saved, 0);
  assert.equal(read(a).stories.find((s) => s.id === id).hearts, 1);
  write(b, "reply", { id, body: "great-work" });
  const reply = read(a).stories.find((s) => s.id === id).replies[0].id;
  assert.throws(() => write(c, "remove-reply", { id, reply }));
  write(a, "remove-reply", { id, reply });
  write(a, "remove-story", { id });
  assert.equal(
    db.prepare("SELECT COUNT(*) n FROM responses WHERE story=?").get(id).n,
    0,
  );
  profile(db, a, { picture: null });
  assert.throws(() => photo(db, b, a.id, version));
});
test("one daily post, resource links, unchanged XP, user frame and moderation", (t) => {
  const { db, a, b, c, write, read } = context(t);
  const day = today();
  const entry = { body: "good", title: "resource", kind: "دوره", day };
  assert.throws(() => write(a, "story", { ...entry, day: day - 1 }));
  assert.throws(() => write(a, "story", { ...entry, url: "javascript:foo" }));
  const before = read(a).stats.xp;
  write(a, "story", { ...entry, url: "https://example.org/" });
  assert.throws(() => write(a, "story", entry));
  assert.ok(read(a).me.available[2]);
  const id = read(a).stories.find((s) => s.author === a.id).id;
  write(a, "story", { ...entry, id, body: "edited" });
  assert.equal(read(a).stats.xp, before);
  assert.equal(read(c).stories.find((s) => s.id === id).body, "edited");
  const post = read(b).stories.find((s) => s.author === b.id);
  write(a, "remove-story", { id: post.id });
  assert.equal(
    read(b).stories.find((s) => s.id === post.id),
    undefined,
  );
  db.prepare("UPDATE members SET active=0 WHERE id=?").run(a.id);
  assert.ok(!JSON.stringify(read(b)).includes("edited"));
});
test("review dates, private deck and earned frame", (t) => {
  const { a, b, write, read } = context(t);
  const todayNum = today();
  write(a, "card", { question: "private card", answer: "private answer" });
  const card = read(a).cards.find((c) => c.question === "private card");
  assert.ok(!JSON.stringify(read(b)).includes("private card"));
  assert.throws(() => write(b, "review", { id: card.id, knew: true }));
  assert.throws(() => write(b, "remove-card", { id: card.id }));
  for (const next of read(a).cards)
    write(a, "review", { id: next.id, knew: true });
  assert.ok(read(a).me.available[3]);
  assert.throws(() => write(a, "review", { id: card.id, knew: true }));
  write(a, "review", { id: card.id, knew: true }, todayNum + 1);
  assert.equal(read(a).cards.find((c) => c.id === card.id).due, todayNum + 4);
  write(a, "review", { id: card.id, knew: false }, todayNum + 4);
  assert.equal(read(a).cards.find((c) => c.id === card.id).due, todayNum + 5);
});
