import { liveText } from "./relay.js";
// 정규화된 경기 → 디스코드 임베드. footer의 `game:<id>`로 기존 메시지를 찾는다.
const COLOR = { before: 0x95a5a6, live: 0xf5a623, win: 0x2ecc71, lose: 0xe74c3c, draw: 0x3498db, cancel: 0x7f8c8d };
export const footerOf = (gameId) => `game:${gameId}`;

const pad = (s, n) => String(s ?? "-").padStart(n, " ");

// ls: { inn:{away:[..],home:[..]}, rheb:{away:[R,H,E,B],home:[..]} }
export function lineScoreTable(g, ls) {
  if (!ls) return null;
  const len = Math.max(ls.inn.away.length, ls.inn.home.length);
  let played = 0;
  for (let i = 0; i < len; i++) if ((ls.inn.away[i] ?? "-") !== "-" || (ls.inn.home[i] ?? "-") !== "-") played = i + 1;
  const cols = Math.max(9, played);
  const head = "     " + Array.from({ length: cols }, (_, i) => pad(i + 1, 2)).join(" ") + "  |  R  H  E  B";
  const row = (name, side) => {
    const inn = Array.from({ length: cols }, (_, i) => pad(ls.inn[side][i] ?? "-", 2)).join(" ");
    const [r, h, e, b] = ls.rheb[side];
    return `${name.slice(0, 3).padEnd(3, " ")}  ${inn}  | ${pad(r, 2)} ${pad(h, 2)} ${pad(e, 2)} ${pad(b, 2)}`;
  };
  return "```\n" + [head, row(g.awayName, "away"), row(g.homeName, "home")].join("\n") + "\n```";
}

export function render(g, ls, teamId = "WO", { hasImage = false, prevDescription = "" } = {}) {
  const title = `${g.awayName} vs ${g.homeName}`;
  const base = { footer: { text: footerOf(g.gameId) } };
  const place = g.stadium ? ` · ${g.stadium}` : "";
  const score = `**${g.awayName} ${g.awayScore} : ${g.homeScore} ${g.homeName}**`;

  if (g.state === "cancel") {
    return { ...base, title: `🍡 ${title}`, description: `경기 취소${g.cancelReason ? ` (${g.cancelReason})` : ""}${place}`, color: COLOR.cancel };
  }
  if (g.state === "before") {
    const sp = g.awayStarter || g.homeStarter ? `\n선발: ${g.awayStarter || "?"} vs ${g.homeStarter || "?"}` : "";
    return { ...base, title: `🍡 ${title}`, description: `경기 전 · ${g.time} 시작${place}${sp}`, color: COLOR.before };
  }
  if (g.state === "final") {
    const mine = g.homeId === teamId ? [g.homeScore, g.awayScore] : [g.awayScore, g.homeScore];
    const color = mine[0] > mine[1] ? COLOR.win : mine[0] < mine[1] ? COLOR.lose : COLOR.draw;
    const pit = [g.win && `승 ${g.win}`, g.lose && `패 ${g.lose}`, g.save && `세 ${g.save}`].filter(Boolean).join(" · ");
    return {
      ...base,
      title: `🍡 경기 종료 — ${title}`,
      description: [score + place, hasImage ? null : lineScoreTable(g, ls), pit].filter(Boolean).join("\n"),
      color,
    };
  }
  return {
    ...base,
    title: `🍡 ${title} — ${g.inning || "진행 중"}`,
    description: [liveText(g, prevDescription) + place, hasImage ? null : lineScoreTable(g, ls)].filter(Boolean).join("\n"),
    color: COLOR.live,
  };
}
