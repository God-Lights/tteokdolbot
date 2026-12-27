// KBO 공식 사이트(koreabaseball.com)의 게임센터 내부 JSON 엔드포인트(ASP.NET WebMethod).
// 비공식이라 구조가 바뀔 수 있음 → 이 파일에서만 파싱하고, 나머지는 정규화된 game 객체만 사용.
const BASE = "https://www.koreabaseball.com";
const HEADERS = {
  "user-agent": "Mozilla/5.0",
  referer: `${BASE}/Schedule/GameCenter/Main.aspx`,
  "content-type": "application/x-www-form-urlencoded",
};

export const KST_OFFSET = 9 * 3600 * 1000;
export const kstDate = (now = new Date()) =>
  new Date(now.getTime() + KST_OFFSET).toISOString().slice(0, 10).replaceAll("-", ""); // YYYYMMDD

async function post(path, params, fetchFn) {
  const r = await fetchFn(BASE + path, { method: "POST", headers: HEADERS, body: new URLSearchParams(params).toString() });
  if (!r.ok) throw new Error(`${path} -> ${r.status}`);
  return r.json();
}

// 실제 응답으로 확인된 값(2025 시즌 전수 조사): GAME_STATE_SC 3 = 종료, 4 = 취소(CANCEL_SC_ID != "0": 1 우천취소, 6 그라운드사정, 99 기타).
// 경기 전/진행 중 값은 비시즌이라 관측 못 함 → 상태 코드에 의존하지 않고 "시작 시각 + 이닝/점수 존재 여부"로 판정.
export function normalize(g, now = new Date()) {
  const cancelled = String(g.CANCEL_SC_ID ?? "0") !== "0" || String(g.GAME_STATE_SC) === "4";
  const started = Number(g.GAME_INN_NO) > 0 || Number(g.T_SCORE_CN ?? 0) + Number(g.B_SCORE_CN ?? 0) > 0;
  const startAt = Date.parse(`${String(g.G_DT).replace(/(\d{4})(\d{2})(\d{2})/, "$1-$2-$3")}T${g.G_TM}:00+09:00`);
  const state = cancelled
    ? "cancel"
    : String(g.GAME_STATE_SC) === "3"
      ? "final"
      : started || !(now.getTime() < startAt)
        ? "live"
        : "before";
  const clean = (s) => (s ?? "").trim();
  return {
    gameId: g.G_ID, srId: g.SR_ID, seasonId: g.SEASON_ID,
    stadium: g.S_NM, time: g.G_TM,
    awayId: g.AWAY_ID, homeId: g.HOME_ID, awayName: g.AWAY_NM, homeName: g.HOME_NM,
    awayScore: Number(g.T_SCORE_CN ?? 0), homeScore: Number(g.B_SCORE_CN ?? 0),
    state, cancelReason: cancelled ? g.CANCEL_SC_NM : "",
    inning: g.GAME_INN_NO ? `${g.GAME_INN_NO}회${g.GAME_TB_SC_NM ?? ""}` : "",
    outs: Number(g.OUT_CN ?? 0),
    // T_P_*: 원정 쪽 현재 선수, B_P_*: 홈 쪽 현재 선수 (초: 원정 타자 vs 홈 투수 / 말: 반대). 진행 중 응답은 비시즌이라 미검증.
    batter: clean(g.GAME_TB_SC_NM === "말" ? g.B_P_NM : g.T_P_NM),
    pitcher: clean(g.GAME_TB_SC_NM === "말" ? g.T_P_NM : g.B_P_NM),
    awayStarter: clean(g.T_PIT_P_NM), homeStarter: clean(g.B_PIT_P_NM),
    win: clean(g.W_PIT_P_NM), lose: clean(g.L_PIT_P_NM), save: clean(g.SV_PIT_P_NM),
  };
}

export async function fetchTeamGames(teamId, date, fetchFn = fetch, now = new Date()) {
  const j = await post("/ws/Main.asmx/GetKboGameList", { leId: 1, srId: "0,1,3,4,5,7,9", date }, fetchFn);
  return (j.game ?? []).map((g) => normalize(g, now)).filter((g) => g.homeId === teamId || g.awayId === teamId);
}

// 이닝별 점수 + R/H/E/B. 실패하면 null. 행 순서: [원정, 홈]
export async function fetchLineScore(g, fetchFn = fetch) {
  try {
    const j = await post("/ws/Schedule.asmx/GetScoreBoardScroll", { leId: 1, srId: g.srId, seasonId: g.seasonId, gameId: g.gameId }, fetchFn);
    const rows = (k) => JSON.parse(j[k]).rows.map((r) => r.row.map((c) => c.Text));
    const inn = rows("table2");
    const rheb = rows("table3");
    if (inn.length !== 2 || rheb.length !== 2) return null;
    return { inn: { away: inn[0], home: inn[1] }, rheb: { away: rheb[0], home: rheb[1] } };
  } catch {
    return null;
  }
}
