// 네이버 스포츠 비공식 API에서 키움 경기 정보를 가져온다.
// ※ 비공식 API라 응답 구조가 바뀔 수 있음 → 파싱은 방어적으로, 실패 시 가능한 정보만 표시.
const BASE = "https://api-gw.sports.naver.com";
const HEADERS = { "user-agent": "Mozilla/5.0", referer: "https://m.sports.naver.com/" };

export const KST_OFFSET = 9 * 3600 * 1000;
export const kstDate = (now = new Date()) =>
  new Date(now.getTime() + KST_OFFSET).toISOString().slice(0, 10);

async function getJson(url, fetchFn) {
  const r = await fetchFn(url, { headers: HEADERS });
  if (!r.ok) throw new Error(`${url} -> ${r.status}`);
  return r.json();
}

export async function fetchTeamGames(teamCode, date, fetchFn = fetch) {
  const url = `${BASE}/schedule/games?upperCategoryId=kbaseball&categoryId=kbo&fromDate=${date}&toDate=${date}&size=50`;
  const j = await getJson(url, fetchFn);
  const games = j?.result?.games ?? [];
  return games.filter((g) => g.homeTeamCode === teamCode || g.awayTeamCode === teamCode);
}

// 이닝별 스코어보드(R/H/E/B 포함). 실패하면 null.
export async function fetchLineScore(gameId, fetchFn = fetch) {
  try {
    const j = await getJson(`${BASE}/schedule/games/${gameId}/record`, fetchFn);
    const sb = j?.result?.recordData?.scoreBoard;
    if (!sb?.inn) return null;
    return { inn: sb.inn, rheb: sb.rheb };
  } catch {
    return null;
  }
}
