// 문자중계 형식: 이전 게시물의 로그를 이어받아, 상태가 바뀐 부분만 새 줄로 추가(최신순).
// 폴링(1분) 간격 기준의 변화만 잡을 수 있어 투구 단위 중계는 아님.
const MAX_LINES = 10;
const HEAD = /^\*\*(\d+)회(초|말)\*\* · (\d+)아웃 · \S+ (\d+) : (\d+) \S+/;

export function parsePrev(desc = "") {
  const m = desc.match(HEAD);
  if (!m) return null;
  const batter = desc.match(/\n타자 (.+?) · 투수 /)?.[1] ?? "";
  const lines = desc.includes("**문자중계**") ? desc.split("**문자중계**\n")[1].split("\n").filter((l) => l.startsWith("- ")) : [];
  return { inn: Number(m[1]), tb: m[2], outs: Number(m[3]), away: Number(m[4]), home: Number(m[5]), batter, lines };
}

export function relayEvents(prev, g) {
  const inn = parseInt(g.inning, 10) || 0;
  const tb = g.inning.endsWith("말") ? "말" : "초";
  const tag = `[${inn}회${tb}]`;
  if (!prev) return [`${tag} 중계 시작`];
  const ev = [];
  const moved = prev.inn !== inn || prev.tb !== tb;
  if (moved) ev.push(`${tag} ${tb === "초" ? g.awayName : g.homeName} 공격 시작`);
  for (const [name, now, before] of [[g.awayName, g.awayScore, prev.away], [g.homeName, g.homeScore, prev.home]]) {
    if (now > before) ev.push(`${tag} ${name} ${now - before}점 득점! (${g.awayName} ${g.awayScore} : ${g.homeScore} ${g.homeName})`);
  }
  if (!moved && g.outs > prev.outs) ev.push(`${tag} ${g.outs}아웃`);
  if (g.batter && g.batter !== prev.batter) ev.push(`${tag} 타자 ${g.batter} 타석${g.pitcher ? ` (투수 ${g.pitcher})` : ""}`);
  return ev;
}

export function liveText(g, prevDescription) {
  const prev = parsePrev(prevDescription);
  const inn = parseInt(g.inning, 10) || 0;
  const tb = g.inning.endsWith("말") ? "말" : "초";
  const head = `**${inn}회${tb}** · ${g.outs}아웃 · ${g.awayName} ${g.awayScore} : ${g.homeScore} ${g.homeName}`;
  const who = g.batter ? `\n타자 ${g.batter} · 투수 ${g.pitcher || "-"}` : "";
  const log = [...relayEvents(prev, g).reverse().map((l) => `- ${l}`), ...(prev?.lines ?? [])].slice(0, MAX_LINES);
  return `${head}${who}\n\n**문자중계**\n${log.join("\n")}`;
}
