import test from "node:test";
import assert from "node:assert/strict";
import { render } from "../src/render.js";
import { runScoreboard } from "../src/scheduled.js";

const game = (o = {}) => ({
  gameId: "20261206WOLG02026", homeTeamCode: "LG", homeTeamName: "LG", awayTeamCode: "WO", awayTeamName: "키움",
  homeTeamScore: 2, awayTeamScore: 5, statusCode: "RESULT", stadium: "잠실", winPitcherName: "A", losePitcherName: "B", ...o,
});
const ls = { inn: { away: [0, 1, 0, 0, 4, 0, 0, 0, 0], home: [0, 0, 2, 0, 0, 0, 0, 0, 0] }, rheb: { away: { r: 5, h: 9, e: 0, b: 3 }, home: { r: 2, h: 6, e: 1, b: 2 } } };

test("종료 경기: 최종 스코어·스코어보드·승패 투수, 키움 승리 색", () => {
  const e = render(game(), ls);
  assert.match(e.title, /경기 종료/);
  assert.match(e.description, /키움 5 : 2 LG/);
  assert.match(e.description, /승 A · 패 B/);
  assert.equal(e.color, 0x2ecc71);
  assert.equal(e.footer.text, "game:20261206WOLG02026");
});

function fakeFetch(g, existing = []) {
  const calls = [];
  const fn = async (url, init = {}) => {
    calls.push([init.method ?? "GET", String(url)]);
    const u = String(url);
    const ok = (b) => new Response(JSON.stringify(b), { status: 200 });
    if (u.includes("/schedule/games?")) return ok({ result: { games: [g] } });
    if (u.endsWith("/record")) return ok({ result: { recordData: { scoreBoard: ls } } });
    if (u.includes("/emojis")) return ok(["heroes", "happy"].map((n, i) => ({ name: n, id: String(i + 1) })));
    if (u.includes("/messages?")) return ok(existing);
    if (init.method === "POST") return ok({ id: "m1" });
    return new Response(null, { status: 204 });
  };
  return { fn, calls };
}
const env = { DISCORD_BOT_TOKEN: "t", KIWOOM_CHANNEL_ID: "c", DEFAULT_GUILD_ID: "g", REACTION_EMOJIS: "heroes,happy,missing" };

test("새 경기: 메시지 게시 후 이모지 반응을 순서대로", async () => {
  const { fn, calls } = fakeFetch(game({ statusCode: "STARTED", statusInfo: "5회초" }));
  await runScoreboard(env, { fetchFn: fn, now: new Date("2026-12-06T12:00:00Z") });
  const reacts = calls.filter(([m]) => m === "PUT").map(([, u]) => decodeURIComponent(u.split("/reactions/")[1].split("/@me")[0]));
  assert.deepEqual(reacts, ["heroes:1", "happy:2"]);
  assert.ok(calls.some(([m]) => m === "POST"));
});

test("진행 중 메시지는 편집, 종료 메시지는 건드리지 않음", async () => {
  const live = { id: "m1", author: { bot: true }, embeds: [{ title: "x", description: "old", footer: { text: "game:20261206WOLG02026" } }] };
  let r = fakeFetch(game(), [live]);
  await runScoreboard(env, { fetchFn: r.fn });
  assert.ok(r.calls.some(([m]) => m === "PATCH"));

  const done = { ...live, embeds: [{ ...live.embeds[0], title: "🍡 경기 종료 — x" }] };
  r = fakeFetch(game(), [done]);
  await runScoreboard(env, { fetchFn: r.fn });
  assert.ok(!r.calls.some(([m]) => m === "PATCH" || m === "POST"));
});
