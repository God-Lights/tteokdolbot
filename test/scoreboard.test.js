import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { render } from "../src/render.js";
import { normalize, fetchTeamGames, fetchLineScore } from "../src/kbo.js";
import { runScoreboard } from "../src/scheduled.js";

// 실제 KBO 응답(2025-06-01 두산@키움, 키움 1:0 승)을 저장한 픽스처
const list = JSON.parse(readFileSync(new URL("./fixtures/game-list.json", import.meta.url)));
const sb = readFileSync(new URL("./fixtures/scoreboard.json", import.meta.url), "utf8");
const raw = list.game.find((g) => g.G_ID === "20250601OBWO0");

test("정규화: 종료 경기", () => {
  const g = normalize(raw);
  assert.equal(g.state, "final");
  assert.deepEqual([g.awayName, g.awayScore, g.homeName, g.homeScore], ["두산", 0, "키움", 1]);
  assert.equal(g.win, "알칸타라");
});

test("정규화: 취소·경기 전·진행 중", () => {
  assert.equal(normalize({ ...raw, CANCEL_SC_ID: "1", CANCEL_SC_NM: "우천취소" }).state, "cancel");
  assert.equal(normalize({ ...raw, GAME_STATE_SC: "1", GAME_INN_NO: 0, T_SCORE_CN: "0", B_SCORE_CN: "0" }, new Date("2025-06-01T12:00:00+09:00")).state, "before");
  const live = normalize({ ...raw, GAME_STATE_SC: "2" });
  assert.equal(live.state, "live");
  assert.equal(live.inning, "9회초");
});

const fakeKbo = (listBody = list, existing = []) => {
  const calls = [];
  const fn = async (url, init = {}) => {
    const u = String(url);
    calls.push([init.method ?? "GET", u]);
    const ok = (b) => new Response(typeof b === "string" ? b : JSON.stringify(b), { status: 200 });
    if (u.includes("GetKboGameList")) return ok(listBody);
    if (u.includes("GetScoreBoardScroll")) return ok(sb);
    if (u.includes("/emojis")) return ok(["heroes", "happy"].map((n, i) => ({ name: n, id: String(i + 1) })));
    if (u.includes("/messages?")) return ok(existing);
    if (init.method === "POST") return ok({ id: "m1" });
    return new Response(null, { status: 204 });
  };
  return { fn, calls };
};

test("키움 경기만 걸러내고 스코어보드 파싱", async () => {
  const { fn } = fakeKbo();
  const games = await fetchTeamGames("WO", "20250601", fn);
  assert.equal(games.length, 1);
  const ls = await fetchLineScore(games[0], fn);
  assert.deepEqual(ls.rheb, { away: ["0", "9", "2", "3"], home: ["1", "5", "1", "0"] });
});

test("종료 임베드: 최종 스코어·스코어보드·승패, 키움 승리 색", async () => {
  const { fn } = fakeKbo();
  const [g] = await fetchTeamGames("WO", "20250601", fn);
  const e = render(g, await fetchLineScore(g, fn));
  assert.match(e.title, /경기 종료/);
  assert.match(e.description, /두산 0 : 1 키움/);
  assert.match(e.description, /승 알칸타라/);
  assert.match(e.description, /R {2}H {2}E {2}B/);
  assert.equal(e.color, 0x2ecc71);
  assert.equal(e.footer.text, "game:20250601OBWO0");
});

// 2025-06-01 12:00Z = KST 21:00 (같은 날)
const env = { DISCORD_BOT_TOKEN: "t", KIWOOM_CHANNEL_ID: "c", DEFAULT_GUILD_ID: "g", REACTION_EMOJIS: "heroes,happy,missing" };
const now = new Date("2025-06-01T12:00:00Z");

test("새 경기: 게시 후 이모지 반응을 순서대로", async () => {
  const { fn, calls } = fakeKbo();
  await runScoreboard(env, { fetchFn: fn, now });
  const reacts = calls.filter(([m]) => m === "PUT").map(([, u]) => decodeURIComponent(u.split("/reactions/")[1].split("/@me")[0]));
  assert.deepEqual(reacts, ["heroes:1", "happy:2"]);
  assert.ok(calls.some(([m, u]) => m === "POST" && u.includes("discord.com")));
});

test("진행 중 메시지는 편집, 종료 메시지는 건드리지 않음", async () => {
  const live = { id: "m1", author: { bot: true }, embeds: [{ title: "x", description: "old", footer: { text: "game:20250601OBWO0" } }] };
  let r = fakeKbo(list, [live]);
  await runScoreboard(env, { fetchFn: r.fn, now });
  assert.ok(r.calls.some(([m]) => m === "PATCH"));

  const done = { ...live, embeds: [{ ...live.embeds[0], title: "🍡 경기 종료 — x" }] };
  r = fakeKbo(list, [done]);
  await runScoreboard(env, { fetchFn: r.fn, now });
  assert.ok(!r.calls.some(([m, u]) => u.includes("discord.com") && (m === "PATCH" || m === "POST")));
});

import { resolveReactions } from "../src/scheduled.js";
test("이모지 해석: 커스텀(heroes)은 name:id, 유니코드는 그대로, 모르는 이름은 제외", async () => {
  const dc = { emojis: async () => [{ name: "heroes", id: "7" }] };
  assert.deepEqual(await resolveReactions(dc, "g", "heroes,👍,👎,nope"), ["heroes:7", "👍", "👎"]);
});
