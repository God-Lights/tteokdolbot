import { fetchTeamGames, fetchLineScore, kstDate } from "./kbo.js";
import { render, footerOf } from "./render.js";
import { discord } from "./discord.js";

// 이모지: REACTION_EMOJIS = 이름 또는 ID 목록(콤마). 길드 커스텀 이모지에서 찾아 반응 형식(name:id)으로 변환.
export async function resolveReactions(dc, guildId, spec) {
  const wanted = spec.split(",").map((s) => s.trim()).filter(Boolean);
  const all = await dc.emojis(guildId);
  return wanted
    .map((w) => all.find((e) => e.id === w || e.name === w))
    .filter(Boolean)
    .map((e) => `${e.name}:${e.id}`);
}

export async function runScoreboard(env, { fetchFn = fetch, now = new Date() } = {}) {
  const dc = discord(env.DISCORD_BOT_TOKEN, fetchFn);
  const ch = env.KIWOOM_CHANNEL_ID;
  const games = await fetchTeamGames(env.KBO_TEAM_CODE ?? "WO", kstDate(now), fetchFn, now);
  if (!games.length) return;

  const recent = await dc.messages(ch);
  for (const g of games) {
    const found = recent.find((m) => m.author?.bot && m.embeds?.[0]?.footer?.text === footerOf(g.gameId));
    // 종료된 경기의 메시지가 이미 최종 상태면 건드리지 않음
    if (found?.embeds[0].title?.includes("경기 종료")) continue;

    const ls = g.state === "before" || g.state === "cancel" ? null : await fetchLineScore(g, fetchFn);
    const embed = render(g, ls, env.KBO_TEAM_CODE ?? "WO");

    if (!found) {
      const msg = await dc.post(ch, embed);
      const reactions = await resolveReactions(dc, env.DEFAULT_GUILD_ID, env.REACTION_EMOJIS ?? "");
      for (const r of reactions) await dc.react(ch, msg.id, r); // 순서 보장
    } else {
      const cur = found.embeds[0];
      if (cur.title !== embed.title || cur.description !== embed.description) await dc.edit(ch, found.id, embed);
    }
  }
}

