// 스코어보드 PNG 생성 (SVG -> resvg-wasm). 폰트는 팀 이름/라벨 글자만 담은 Noto Sans KR 서브셋.
import { initWasm, Resvg } from "@resvg/resvg-wasm";

const FAMILY = "Noto Sans KR";
let ready;
let fontBytes;

async function init() {
  if (!ready) {
    ready = (async () => {
      const { wasm, font } = await import("./assets.js");
      await initWasm(wasm);
      fontBytes = new Uint8Array(font);
    })();
  }
  return ready;
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const num = (v) => (v == null || v === "-" || v === "" ? null : Number(v));

// g: 정규화된 경기, ls: { inn:{away,home}, rheb:{away,home} }
export function scoreboardSvg(g, ls) {
  const len = Math.max(ls.inn.away.length, ls.inn.home.length);
  let played = 0;
  for (let i = 0; i < len; i++) if (num(ls.inn.away[i]) != null || num(ls.inn.home[i]) != null) played = i + 1;
  const n = Math.max(9, played);

  const PAD = 28, NAME = 200, CELL = 58, GAP = 26, STAT = 66, TOP = 66, HEAD = 52, ROW = 76;
  const W = PAD * 2 + NAME + n * CELL + GAP + 4 * STAT;
  const H = TOP + HEAD + 2 * ROW + PAD;
  const x0 = PAD + NAME; // 이닝 시작 x
  const sx = x0 + n * CELL + GAP; // R H E B 시작 x
  const live = g.state === "live";
  const curSide = live && g.inning.endsWith("말") ? "home" : "away";
  const curInn = live ? parseInt(g.inning, 10) : 0;
  const label = g.state === "final" ? "경기 종료" : g.inning || "진행 중";

  const sides = [["away", g.awayName, g.awayScore], ["home", g.homeName, g.homeScore]];
  const leader = g.awayScore === g.homeScore ? null : g.awayScore > g.homeScore ? "away" : "home";
  const t = (x, y, size, fill, text, anchor = "middle", weight = 700) =>
    `<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}">${esc(text)}</text>`;
  const base = (cy, size) => cy + size * 0.36;

  let out = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="${FAMILY}">`;
  out += `<rect width="${W}" height="${H}" rx="22" fill="#1e1f24"/>`;
  out += t(PAD, 42, 30, live ? "#f5a623" : "#e8e8ec", label, "start");
  out += t(W - PAD, 40, 22, "#7d828c", "JUST HEROES", "end");
  out += `<rect x="${PAD}" y="${TOP}" width="${W - PAD * 2}" height="${HEAD}" rx="10" fill="#570a1c"/>`;
  for (let i = 0; i < n; i++) out += t(x0 + i * CELL + CELL / 2, base(TOP + HEAD / 2, 24), 24, "#f2dde2", i + 1);
  ["R", "H", "E", "B"].forEach((l, i) => (out += t(sx + i * STAT + STAT / 2, base(TOP + HEAD / 2, 24), 24, "#f5c542", l)));

  sides.forEach(([side, name, score], r) => {
    const y = TOP + HEAD + r * ROW;
    const cy = y + ROW / 2;
    out += `<rect x="${PAD}" y="${y}" width="${W - PAD * 2}" height="${ROW}" fill="${r ? "#2a2b31" : "#25262b"}"/>`;
    if (live && side === curSide && curInn >= 1 && curInn <= n)
      out += `<rect x="${x0 + (curInn - 1) * CELL + 3}" y="${y + 6}" width="${CELL - 6}" height="${ROW - 12}" rx="8" fill="#7a1a33"/>`;
    out += t(PAD + 18, base(cy, 32), 32, side === leader ? "#f5c542" : "#f2f2f5", name, "start");
    for (let i = 0; i < n; i++) {
      const v = num(ls.inn[side][i]);
      out += t(x0 + i * CELL + CELL / 2, base(cy, 28), 28, v == null ? "#555962" : v > 0 ? "#ffffff" : "#9ba0aa", v == null ? "-" : v);
    }
    const [R, Hh, E, B] = ls.rheb[side];
    out += t(sx + STAT / 2, base(cy, 38), 38, side === leader ? "#f5c542" : "#ffffff", R ?? score);
    [Hh, E, B].forEach((v, i) => (out += t(sx + (i + 1) * STAT + STAT / 2, base(cy, 28), 28, "#cfd2d8", v ?? "-")));
  });
  out += `<rect x="${sx - GAP / 2}" y="${TOP + HEAD}" width="2" height="${2 * ROW}" fill="#3a3c44"/>`;
  return out + "</svg>";
}

// 실패하면 null (호출 측은 텍스트 대체 표시로 폴백)
export async function scoreboardPng(g, ls) {
  try {
    await init();
    const r = new Resvg(scoreboardSvg(g, ls), {
      fitTo: { mode: "zoom", value: 2 },
      font: { fontBuffers: [fontBytes], defaultFontFamily: FAMILY },
    });
    return r.render().asPng();
  } catch (e) {
    console.error("스코어보드 이미지 생성 실패", e.message);
    return null;
  }
}
