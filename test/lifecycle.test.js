import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { normalize } from "../src/kbo.js";
import { render } from "../src/render.js";
import { runScoreboard } from "../src/scheduled.js";
import { bodyOf } from "./helpers.js";

const fx = (n) => JSON.parse(readFileSync(new URL(`./fixtures/${n}`, import.meta.url), "utf8"));
const raw = fx("game-list.json").game.find((g) => g.G_ID === "20250601OBWO0"); // 실제 종료 경기 응답
const sb = readFileSync(new URL("./fixtures/scoreboard.json", import.meta.url), "utf8");
const kst = (hhmm) => new Date(`2025-06-01T${hhmm}:00+09:00`);

// 실제 취소 경기 응답 (2025-07-19 삼성@키움 우천취소)
test("실제 우천취소 응답 -> cancel 상태와 취소 임베드", () => {
  const c = fx("game-list-cancel.json").game.find((g) => g.G_ID === "20250719WOSS0");
  const g = normalize(c, new Date("2025-07-19T12:00:00+09:00"));
  assert.equal(g.state, "cancel");
  const e = render(g, null);
  assert.match(e.description, /경기 취소 \(우천취소\)/);
});

test("상태 코드에 의존하지 않는 판정: 시작 전/진행 중/종료", () => {
  const pre = { ...raw, GAME_STATE_SC: "1", GAME_INN_NO: 0, T_SCORE_CN: "0", B_SCORE_CN: "0" };
  assert.equal(normalize(pre, kst("13:00")).state, "before");
  assert.equal(normalize({ ...pre, GAME_STATE_SC: "2" }, kst("13:00")).state, "before"); // 코드가 달라도 시간 기준
  assert.equal(normalize(pre, kst("14:05")).state, "live"); // 시작 시각 지남
  assert.equal(normalize({ ...pre, GAME_STATE_SC: "2", GAME_INN_NO: 3, GAME_TB_SC_NM: "말", T_SCORE_CN: "0", B_SCORE_CN: "1" }, kst("15:00")).state, "live");
  assert.equal(normalize(raw, kst("17:00")).state, "final");
});

// 하루 경기 진행을 시뮬레이션: 디스코드 채널 상태를 가진 가짜 서버
function sim() {
  const channel = []; // 메시지들
  let current = raw;
  const log = [];
  const fn = async (url, init = {}) => {
    const u = String(url), m = init.method ?? "GET";
    const ok = (b) => new Response(JSON.stringify(b), { status: 200 });
    if (u.includes("GetKboGameList")) return ok({ game: [current] });
    if (u.includes("GetScoreBoardScroll")) return new Response(sb, { status: 200 });
    if (u.includes("/emojis")) return ok([]);
    if (u.includes("/messages?")) return ok([...channel].reverse());
    if (m === "POST" && u.endsWith("/channels/c/messages")) {
      const b = bodyOf(init); const msg = { id: String(channel.length + 1), author: { bot: true }, embeds: b.embeds, png: b.file ? b.file.size : 0 };
      channel.push(msg); log.push("POST"); return ok(msg);
    }
    if (m === "PATCH") {
      const b = bodyOf(init); const t = channel.find((x) => u.endsWith(`/messages/${x.id}`)); t.embeds = b.embeds; t.png = b.file ? b.file.size : t.png; log.push("PATCH"); return ok({});
    }
    return new Response(null, { status: 204 });
  };
  return { channel, log, fn, set: (g) => (current = g) };
}
const env = { DISCORD_BOT_TOKEN: "t", KIWOOM_CHANNEL_ID: "c", DEFAULT_GUILD_ID: "g", REACTION_EMOJIS: "" };

test("경기 진행 시뮬레이션: 경기 전 게시 -> 진행 중 편집 -> 종료 편집 -> 이후 변경 없음", async () => {
  const s = sim();
  const run = (t) => runScoreboard(env, { fetchFn: s.fn, now: kst(t) });
  const base = { ...raw, GAME_INN_NO: 0, T_SCORE_CN: "0", B_SCORE_CN: "0", GAME_STATE_SC: "1" };

  s.set(base); await run("12:00");
  assert.equal(s.channel.length, 1);
  assert.match(s.channel[0].embeds[0].description, /경기 전 · 14:00 시작/);

  await run("12:01"); // 변화 없으면 편집하지 않음
  assert.deepEqual(s.log, ["POST"]);

  s.set({ ...base, GAME_STATE_SC: "2", GAME_INN_NO: 3, GAME_TB_SC_NM: "초", T_SCORE_CN: "0", B_SCORE_CN: "1" }); await run("14:40");
  assert.match(s.channel[0].embeds[0].title, /3회초/);
  assert.match(s.channel[0].embeds[0].description, /두산 0 : 1 키움/);

  s.set({ ...base, GAME_STATE_SC: "2", GAME_INN_NO: 7, GAME_TB_SC_NM: "말", T_SCORE_CN: "2", B_SCORE_CN: "3" }); await run("16:10");
  assert.match(s.channel[0].embeds[0].title, /7회말/);
  const live = s.channel[0].embeds[0].description;
  assert.match(live, /\*\*문자중계\*\*/);
  assert.match(live, /- \[7회말\] 키움 공격 시작/); // 문자중계 줄 누적
  assert.match(live, /- \[3회초\]/); // 이전 회차 기록 유지
  assert.equal(s.channel[0].embeds[0].image.url, "attachment://scoreboard.png");

  s.set(raw); await run("16:45");
  const done = s.channel[0].embeds[0];
  assert.match(done.title, /경기 종료/);
  assert.match(done.description, /승 알칸타라/);
  assert.equal(done.image.url, "attachment://scoreboard.png"); // 텍스트 표 대신 스코어보드 이미지
  assert.ok(s.channel[0].png > 5000);
  assert.ok(!done.description.includes("```"));
  assert.ok(!done.description.includes("문자중계")); // 종료 후엔 스코어보드와 결과만

  const before = s.log.length;
  await run("16:46"); await run("17:30");
  assert.equal(s.log.length, before); // 종료 후엔 더 이상 편집/게시 없음
  assert.equal(s.channel.length, 1); // 경기당 메시지 1개
});
