// 경기 → 디스코드 임베드. footer의 `game:<id>`로 기존 메시지를 찾는다.
const COLOR = { before: 0x95a5a6, live: 0xf5a623, win: 0x2ecc71, lose: 0xe74c3c, draw: 0x3498db, cancel: 0x7f8c8d };
export const footerOf = (gameId) => `game:${gameId}`;

const pad = (s, n) => String(s ?? "-").padStart(n, " ");

export function lineScoreTable(g, ls) {
  if (!ls) return null;
  const n = Math.max(9, ls.inn.home?.length ?? 0, ls.inn.away?.length ?? 0);
  const head = "     " + Array.from({ length: n }, (_, i) => pad(i + 1, 2)).join(" ") + "  |  R  H  E  B";
  const row = (name, side) => {
    const inn = Array.from({ length: n }, (_, i) => pad(ls.inn[side]?.[i] ?? "", 2)).join(" ");
    const t = ls.rheb?.[side] ?? {};
    return `${name.slice(0, 4).padEnd(4, " ")} ${inn}  | ${pad(t.r, 2)} ${pad(t.h, 2)} ${pad(t.e, 2)} ${pad(t.b, 2)}`;
  };
  return "```\n" + [head, row(g.awayTeamName, "away"), row(g.homeTeamName, "home")].join("\n") + "\n```";
}

export function render(g, ls, teamCode = "WO") {
  const title = `${g.awayTeamName} vs ${g.homeTeamName}`;
  const base = { footer: { text: footerOf(g.gameId) } };
  const place = g.stadium ? ` · ${g.stadium}` : "";
  const score = `**${g.awayTeamName} ${g.awayTeamScore ?? 0} : ${g.homeTeamScore ?? 0} ${g.homeTeamName}**`;

  if (g.cancel) {
    return { ...base, title: `🍡 ${title}`, description: `경기 취소${g.cancelReason ? ` (${g.cancelReason})` : ""}${place}`, color: COLOR.cancel };
  }
  if (g.statusCode === "BEFORE") {
    const t = g.gameDateTime?.slice(11, 16) ?? "";
    const sp = g.awayStarterName || g.homeStarterName ? `\n선발: ${g.awayStarterName ?? "?"} vs ${g.homeStarterName ?? "?"}` : "";
    return { ...base, title: `🍡 ${title}`, description: `경기 전 · ${t} 시작${place}${sp}`, color: COLOR.before };
  }
  if (g.statusCode === "RESULT") {
    const mine = g.homeTeamCode === teamCode ? [g.homeTeamScore, g.awayTeamScore] : [g.awayTeamScore, g.homeTeamScore];
    const color = mine[0] > mine[1] ? COLOR.win : mine[0] < mine[1] ? COLOR.lose : COLOR.draw;
    const pit = [g.winPitcherName && `승 ${g.winPitcherName}`, g.losePitcherName && `패 ${g.losePitcherName}`].filter(Boolean).join(" · ");
    return {
      ...base,
      title: `🍡 경기 종료 — ${title}`,
      description: [score, lineScoreTable(g, ls), pit].filter(Boolean).join("\n"),
      color,
    };
  }
  return {
    ...base,
    title: `🍡 ${title} — ${g.statusInfo ?? "진행 중"}`,
    description: [score + place, lineScoreTable(g, ls)].filter(Boolean).join("\n"),
    color: COLOR.live,
  };
}
