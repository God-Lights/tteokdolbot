// 가짜 경기 데이터로 "경기 전 -> 진행 -> 종료" 전체 흐름을 실제 디스코드 채널에 돌려 검증한다.
// KBO 호출만 가짜로 바꾸고, 봇 코드(runScoreboard)·디스코드 호출·이모지는 실제 그대로 쓴다.
// 사용: DISCORD_BOT_TOKEN=... SIM_CHANNEL_ID=... [SIM_DELAY_SEC=10] [SIM_CLEANUP=true] node scripts/simulate-game.mjs
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { runScoreboard } from "../src/scheduled.js";
import { discord } from "../src/discord.js";
import { footerOf } from "../src/render.js";

const AWAY = [0, 0, 1, 0, 2, 0, 0, 0, 0]; // 가상팀(원정) 이닝별 득점
const HOME = [0, 1, 0, 0, 0, 2, 0, 2, null]; // 키움(홈), 9회말 미진행(null)
const kstHm = (ms) => new Date(ms + 9 * 3600e3).toISOString().slice(11, 16);
const kstDay = (ms) => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10).replaceAll("-", "");
const sum = (a) => a.reduce((t, v) => t + (v ?? 0), 0);

// 반이닝 k(1~17)까지 진행된 상태의 경기 한 프레임
export function frame(k, { gameId, now }) {
  const inn = Math.ceil(k / 2);
  const away = AWAY.map((v, i) => (k >= 2 * i + 1 ? v : null));
  const home = HOME.map((v, i) => (k >= 2 * i + 2 ? v : null));
  return { k, inn, tb: k % 2 ? "초" : "말", away, home, gameId, now };
}

function rawGame(f, state) {
  const base = {
    G_ID: f.gameId, SR_ID: 0, SEASON_ID: 2099, G_DT: kstDay(f.now), G_TM: kstHm(f.now + 3600e3),
    S_NM: "시뮬레이션 구장", AWAY_ID: "ZZ", HOME_ID: "WO", AWAY_NM: "가상팀", HOME_NM: "키움",
    CANCEL_SC_ID: "0", CANCEL_SC_NM: "정상경기", T_PIT_P_NM: "가상선발 ", B_PIT_P_NM: "키움선발 ",
    W_PIT_P_NM: "", L_PIT_P_NM: "", SV_PIT_P_NM: "", OUT_CN: f.k % 3,
    // 초: 원정(T) 타자 vs 홈(B) 투수 / 말: 반대
    T_P_NM: f.k % 2 ? `가상타자${f.inn}` : "가상투수", B_P_NM: f.k % 2 ? "키움투수" : `키움타자${f.inn}`,
  };
  if (state === "before") return { ...base, GAME_STATE_SC: "1", GAME_INN_NO: 0, GAME_TB_SC_NM: "초", T_SCORE_CN: "0", B_SCORE_CN: "0" };
  const live = { ...base, GAME_STATE_SC: "2", GAME_INN_NO: f.inn, GAME_TB_SC_NM: f.tb, T_SCORE_CN: String(sum(f.away)), B_SCORE_CN: String(sum(f.home)) };
  return state === "final" ? { ...live, GAME_STATE_SC: "3", W_PIT_P_NM: "키움구원", L_PIT_P_NM: "가상선발", SV_PIT_P_NM: "키움마무리" } : live;
}

function scoreboardJson(f) {
  const cell = (v) => ({ Text: v == null ? "-" : String(v) });
  const table = (rows) => JSON.stringify({ rows: rows.map((r) => ({ row: r.map(cell) })) });
  const pad = (a) => [...a, ...Array(12 - a.length).fill(null)];
  const rheb = (a) => [sum(a), sum(a) + 3, 0, 1];
  return { table2: table([pad(f.away), pad(f.home)]), table3: table([rheb(f.away), rheb(f.home)]) };
}

export async function simulate({ env, fetchFn = fetch, delayMs = 10000, cleanup = true, log = console.log }) {
  const now = Date.now();
  const gameId = `SIM${now}`;
  const calls = { POST: 0, PATCH: 0 };
  let current = { frame: null, state: "before" };

  // KBO 호출만 가짜. 디스코드 호출은 실제로 통과(횟수만 기록).
  const wrapped = async (url, init = {}) => {
    const u = String(url);
    if (u.includes("GetKboGameList")) return Response.json({ game: [rawGame(current.frame, current.state)] });
    if (u.includes("GetScoreBoardScroll")) return Response.json(scoreboardJson(current.frame));
    const m = init.method ?? "GET";
    if (u.includes("discord.com") && (m === "POST" || m === "PATCH") && /\/messages(\/\d+)?$/.test(u)) calls[m]++;
    return fetchFn(url, init);
  };

  const dc = discord(env.DISCORD_BOT_TOKEN, fetchFn);
  const ch = env.KIWOOM_CHANNEL_ID;
  const read = async () => (await dc.messages(ch, 30)).find((m) => m.embeds?.[0]?.footer?.text === footerOf(gameId));
  const step = async (label, f, state, expect) => {
    current = { frame: f, state };
    await runScoreboard(env, { fetchFn: wrapped, now: new Date() });
    const msg = await read();
    const e = msg?.embeds?.[0];
    const ok = !!e && expect.every((re) => re.test(`${e.title}\n${e.description}`));
    if (e && state !== "before") {
      // 사용자가 보는 이미지(임베드 image.url) 우선, 없으면 첨부 목록. 실제로 내려받아 PNG인지 확인.
      const url = [e.image?.url, msg.attachments?.[0]?.url].find((u) => /^https?:/.test(u ?? ""));
      const res = url ? await fetchFn(url) : null;
      const bytes = res?.ok ? new Uint8Array(await res.arrayBuffer()) : null;
      const png = bytes && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 && bytes.length > 5000;
      log(`${png ? "OK  " : "FAIL"}   스코어보드 이미지 첨부 (${bytes ? bytes.length : 0} bytes)`);
      if (!png) throw new Error(`스코어보드 이미지 없음: ${label}\n${JSON.stringify({ title: e.title, image: e.image, attachments: msg.attachments, calls, url, status: res?.status })}`);
    }
    log(`${ok ? "OK  " : "FAIL"} ${label}${e ? ` -> ${e.title}` : " -> 메시지 없음"}`);
    if (!ok) throw new Error(`검증 실패: ${label}\n${e ? e.title + "\n" + e.description : ""}`);
    await new Promise((r) => setTimeout(r, delayMs));
  };

  try {
    await step("경기 전", frame(0, { gameId, now }), "before", [/경기 전/, /가상선발 vs 키움선발|가상선발/]);
    for (const k of [1, 4, 7, 10, 13, 16, 17]) {
      const f = frame(k, { gameId, now });
      await step(`진행 중 ${f.inn}회${f.tb}`, f, "live", [new RegExp(`${f.inn}회${f.tb}`), new RegExp(`가상팀 ${sum(f.away)} : ${sum(f.home)} 키움`), /\*\*문자중계\*\*/, /타자 /]);
    }
    const last = frame(17, { gameId, now });
    await step("경기 종료", last, "final", [/경기 종료/, /가상팀 3 : 5 키움/, /승 키움구원/, /세 키움마무리/]);

    const before = { ...calls };
    await runScoreboard(env, { fetchFn: wrapped, now: new Date() });
    await runScoreboard(env, { fetchFn: wrapped, now: new Date() });
    if (calls.POST !== before.POST || calls.PATCH !== before.PATCH) throw new Error("종료 후에도 메시지가 수정/추가됨");
    log("OK   종료 후 추가 수정 없음");
    if (calls.POST !== 1) throw new Error(`경기당 메시지 1개여야 함 (POST ${calls.POST}회)`);
    log(`OK   경기당 메시지 1개 (게시 ${calls.POST}, 수정 ${calls.PATCH})`);
  } finally {
    if (cleanup) {
      const msg = await read().catch(() => null);
      if (msg) await dc.delete(ch, msg.id).then(() => log("시뮬레이션 메시지 삭제")).catch((e) => log("삭제 실패:", e.message));
    }
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const toml = readFileSync(new URL("../wrangler.toml", import.meta.url), "utf8");
  const vars = Object.fromEntries([...toml.matchAll(/^([A-Z_]+)\s*=\s*"([^"]*)"/gm)].map((m) => [m[1], m[2]]));
  const { DISCORD_BOT_TOKEN, SIM_CHANNEL_ID, SIM_DELAY_SEC = "10", SIM_CLEANUP = "true" } = process.env;
  if (!DISCORD_BOT_TOKEN || !SIM_CHANNEL_ID) throw new Error("DISCORD_BOT_TOKEN, SIM_CHANNEL_ID 필요");
  await simulate({
    env: { ...vars, DISCORD_BOT_TOKEN, KIWOOM_CHANNEL_ID: SIM_CHANNEL_ID },
    delayMs: Number(SIM_DELAY_SEC) * 1000,
    cleanup: SIM_CLEANUP !== "false",
  }).catch((e) => { console.error(e.message); process.exit(1); });
}
