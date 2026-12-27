import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseRss, pickNews, digestEmbed, slotLabel, runNewsDigest, NEWS_CRON } from "../src/newsfeed.js";
import worker from "../src/index.js";

// 실제 구글 뉴스 RSS 응답(12건)
const xml = readFileSync(new URL("./fixtures/google-news.xml", import.meta.url), "utf8");

test("RSS 파싱: 제목 끝 매체명 제거, 링크·매체·시간", () => {
  const items = parseRss(xml);
  assert.equal(items.length, 12);
  assert.equal(items[0].title, "프로야구 흥행 과실, 상위 1% 선수들이 다 먹는다");
  assert.equal(items[0].source, "중앙일보");
  assert.match(items[0].link, /^https:\/\/news\.google\.com\/rss\/articles\//);
  assert.ok(items[0].time > 0);
});

test("pickNews: 이미 올린 기사·섹션 간 중복 제외", () => {
  const items = parseRss(xml);
  const seen = [items[0].link.match(/articles\/([^?]+)/)[1]];
  const g = pickNews([{ name: "A", items, max: 3 }, { name: "B", items, max: 3 }], seen);
  assert.equal(g[0].picked.length, 3);
  assert.ok(!g[0].picked.some((n) => n.link === items[0].link));
  const all = g.flatMap((x) => x.picked.map((n) => n.link));
  assert.equal(new Set(all).size, all.length);
});

test("시각 라벨(KST)과 크론 UTC 대응", () => {
  assert.equal(slotLabel(new Date("2026-12-27T00:00:00Z")), "아침 9시");
  assert.equal(slotLabel(new Date("2026-12-27T03:00:00Z")), "점심 12시");
  assert.equal(slotLabel(new Date("2026-12-27T10:00:00Z")), "저녁 7시");
  assert.equal(NEWS_CRON, "0 0,3,10 * * *");
});

const env = { DISCORD_BOT_TOKEN: "t", NEWS_CHANNEL_ID: "n", DEFAULT_GUILD_ID: "g", REACTION_EMOJIS: "heroes" };
const fake = (existing = []) => {
  const calls = [];
  const fn = async (url, init = {}) => {
    const u = String(url), m = init.method ?? "GET";
    calls.push([m, u, init.body]);
    if (u.includes("news.google.com")) return new Response(xml, { status: 200 });
    const ok = (b) => new Response(JSON.stringify(b), { status: 200 });
    if (u.includes("/emojis")) return ok([{ name: "heroes", id: "1" }]);
    if (u.includes("/messages?")) return ok(existing);
    if (m === "POST") return ok({ id: "m1" });
    return new Response(null, { status: 204 });
  };
  return { fn, calls };
};

test("정시 게시: 임베드 1개 + 반응, 이미 올린 기사는 다음 회차에서 제외", async () => {
  const a = fake();
  await runNewsDigest(env, { fetchFn: a.fn, now: new Date("2026-12-27T00:00:00Z") });
  const post = a.calls.find(([m, u]) => m === "POST" && u.endsWith("/channels/n/messages"));
  const embed = JSON.parse(post[2]).embeds[0];
  assert.match(embed.title, /아침 9시/);
  assert.ok(embed.description.length < 4096);
  assert.equal(a.calls.filter(([m]) => m === "PUT").length, 1);

  // 방금 올린 임베드가 채널에 있는 상태로 같은 기사만 다시 오면 게시하지 않음
  const b = fake([{ author: { bot: true }, embeds: [embed] }]);
  const wide = { ...env };
  await runNewsDigest(wide, { fetchFn: b.fn, now: new Date("2026-12-27T03:00:00Z") });
  const second = b.calls.find(([m, u]) => m === "POST" && u.endsWith("/channels/n/messages"));
  if (second) {
    const again = JSON.parse(second[2]).embeds[0].description;
    for (const id of embed.description.matchAll(/articles\/([^?\s)]+)/g)) assert.ok(!again.includes(id[1]));
  }
});

test("scheduled: 뉴스 크론은 뉴스, 그 외는 경기 스코어보드", async () => {
  const seen = [];
  const orig = globalThis.fetch;
  globalThis.fetch = async (u) => { seen.push(String(u)); return new Response("{}", { status: 200 }); };
  try {
    const waits = [];
    const ctx = { waitUntil: (p) => waits.push(p) };
    await worker.scheduled({ cron: NEWS_CRON, scheduledTime: Date.parse("2026-12-27T00:00:00Z") }, env, ctx);
    await Promise.allSettled(waits);
    assert.ok(seen.some((u) => u.includes("news.google.com")));
    seen.length = 0;
    await worker.scheduled({ cron: "* * * * *", scheduledTime: Date.now() }, env, { waitUntil: (p) => waits.push(p) });
    await Promise.allSettled(waits);
    assert.ok(seen.some((u) => u.includes("koreabaseball.com")));
  } finally {
    globalThis.fetch = orig;
  }
});
