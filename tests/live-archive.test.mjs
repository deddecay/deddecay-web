import test from "node:test";
import assert from "node:assert/strict";

process.env.TZ = "UTC";

const { splitLives, groupLivesByYear, startOfTodayJst } = await import("../src/lib/microcms.ts");

// JST の日付 → microCMS が返す形（UTC の ISO）
const jst = (ymd, hm = "00:00") => new Date(`${ymd}T${hm}:00+09:00`).toISOString();
const live = (id, ymd, hm) => ({ id, eventDate: jst(ymd, hm), publishedAt: "2026-01-01T00:00:00.000Z" });

// 今 = JST 2026-12-04 19:22
const now = new Date("2026-12-04T19:22:00+09:00");

test("今日 0:00（JST）の境界", () => {
  assert.equal(new Date(startOfTodayJst(now)).toISOString(), "2026-12-03T15:00:00.000Z");
  // JST 0:30 は UTC では前日だが、JST の今日として扱う
  assert.equal(new Date(startOfTodayJst(new Date("2026-12-04T00:30:00+09:00"))).toISOString(), "2026-12-03T15:00:00.000Z");
});

test("予定は開催日の近い順、過去は新しい順。当日の公演は予定に残る", () => {
  const entries = [
    live("a", "2027-01-20"),
    live("b", "2025-05-03"),
    live("today-early", "2026-12-04", "00:00"),
    live("c", "2026-12-06"),
    live("yesterday", "2026-12-03", "23:59"),
    live("d", "2026-07-19"),
  ];
  const { upcoming, past } = splitLives(entries, now);
  assert.deepEqual(upcoming.map((e) => e.id), ["today-early", "c", "a"]);
  assert.deepEqual(past.map((e) => e.id), ["yesterday", "d", "b"]);
});

test("eventDate が無ければ publishedAt を使う", () => {
  const { upcoming, past } = splitLives(
    [{ id: "x", publishedAt: jst("2026-12-10") }, { id: "y", publishedAt: jst("2026-11-01") }],
    now
  );
  assert.deepEqual(upcoming.map((e) => e.id), ["x"]);
  assert.deepEqual(past.map((e) => e.id), ["y"]);
});

test("年ごとの見出しは JST の年で分ける（JST 1/1 0:00 は新しい年）", () => {
  const { past } = splitLives(
    [live("p1", "2026-01-01", "00:00"), live("p2", "2025-12-31", "23:00"), live("p3", "2026-07-19"), live("p4", "2025-04-12")],
    now
  );
  const groups = groupLivesByYear(past);
  assert.deepEqual(groups.map((g) => [g.year, g.items.map((e) => e.id)]), [
    ["2026", ["p3", "p1"]],
    ["2025", ["p2", "p4"]],
  ]);
});
