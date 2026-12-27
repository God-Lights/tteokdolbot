// 구글 뉴스 RSS(키 불필요)에서 KBO 뉴스를 모아 정해진 시각에 뉴스 채널에 요약 게시.
import { discord } from "./discord.js";
import { resolveReactions } from "./scheduled.js";
import { KST_OFFSET } from "./kbo.js";

// KST 09:00 / 12:00 / 19:00 = UTC 00:00 / 03:00 / 10:00 (wrangler.toml crons와 일치해야 함)
export const NEWS_CRON = "0 0,3,10 * * *";

const SECTIONS = [
  { name: "키움 히어로즈", query: "키움 히어로즈 when:1d", max: 3 },
  { name: "KBO", query: "KBO when:1d", max: 5 },
];

const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const decode = (s) =>
  s
    .replace(/<!\[CDATA\[(.*?)\]\]>/gs, "$1")
    .replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e) => {
      if (e[0] === "#") {
        const c = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
        return Number.isFinite(c) ? String.fromCodePoint(c) : m;
      }
      return ENT[e.toLowerCase()] ?? m;
    });
const tag = (block, name) => {
  const m = block.match(new RegExp(`<${name}[^>]*>(.*?)</${name}>`, "s"));
  return m ? decode(m[1]).trim() : "";
};

export function parseRss(xml) {
  return [...xml.matchAll(/<item>(.*?)<\/item>/gs)].map(([, b]) => {
    const source = tag(b, "source");
    let title = tag(b, "title");
    if (source && title.endsWith(` - ${source}`)) title = title.slice(0, -(source.length + 3)); // 제목 끝의 매체명 제거
    return { title, link: tag(b, "link"), source, time: Date.parse(tag(b, "pubDate")) || 0 };
  }).filter((x) => x.title && x.link);
}

export async function fetchNews(query, fetchFn = fetch) {
  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=ko&gl=KR&ceid=KR:ko`;
  const r = await fetchFn(url, { headers: { "user-agent": "Mozilla/5.0" } });
  if (!r.ok) throw new Error(`news ${r.status}`);
  return parseRss(await r.text());
}

const articleId = (link) => link.match(/\/articles\/([^?\s)]+)/)?.[1] ?? link;
const normTitle = (t) => t.replace(/[\s\[\]()'"‘’“”·…\-]/g, "").toLowerCase();
const esc = (s) => s.replace(/([\[\]])/g, "\\$1");

export const slotLabel = (now) => {
  const h = new Date(now.getTime() + KST_OFFSET).getUTCHours();
  return h < 11 ? "아침 9시" : h < 15 ? "점심 12시" : "저녁 7시";
};

// 이미 올린 기사 제외, 섹션 간 중복 제거, 최신순
export function pickNews(sections, seenIds) {
  const ids = new Set(seenIds);
  const titles = new Set();
  return sections.map(({ name, items, max }) => {
    const picked = [];
    for (const it of [...items].sort((a, b) => b.time - a.time)) {
      if (picked.length >= max) break;
      const id = articleId(it.link), nt = normTitle(it.title);
      if (ids.has(id) || titles.has(nt)) continue;
      ids.add(id); titles.add(nt); picked.push(it);
    }
    return { name, picked };
  }).filter((s) => s.picked.length);
}

export function digestEmbed(groups, now) {
  const lines = groups.map(({ name, picked }) =>
    `**${name}**\n` + picked.map((n) => `- [${esc(n.title.slice(0, 100))}](${n.link})${n.source ? ` · ${n.source}` : ""}`).join("\n"),
  );
  return { title: `KBO 뉴스 · ${slotLabel(now)}`, description: lines.join("\n\n"), color: 0x570a1c };
}

export async function runNewsDigest(env, { fetchFn = fetch, now = new Date() } = {}) {
  const dc = discord(env.DISCORD_BOT_TOKEN, fetchFn);
  const ch = env.NEWS_CHANNEL_ID;
  const sections = [];
  for (const s of SECTIONS) {
    try {
      sections.push({ ...s, items: await fetchNews(s.query, fetchFn) });
    } catch (e) {
      console.error("뉴스 수집 실패", s.name, e.message);
    }
  }
  const recent = await dc.messages(ch, 100);
  const seen = recent
    .filter((m) => m.author?.bot)
    .flatMap((m) => [...(m.embeds?.[0]?.description ?? "").matchAll(/\/articles\/([^?\s)]+)/g)].map((x) => x[1]));
  const groups = pickNews(sections, seen);
  if (!groups.length) return; // 새 기사가 없으면 게시하지 않음

  const msg = await dc.send(ch, { embeds: [digestEmbed(groups, now)] });
  for (const r of await resolveReactions(dc, env.DEFAULT_GUILD_ID, env.REACTION_EMOJIS ?? "")) await dc.react(ch, msg.id, r);
}
