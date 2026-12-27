import { fetchTeamGames, fetchLineScore, kstDate } from "./kbo.js";
import { render, footerOf } from "./render.js";
import { discord } from "./discord.js";
import { scoreboardPng } from "./image.js";

// 이모지: REACTION_EMOJIS = 커스텀 이모지 이름/ID 또는 유니코드 이모지 목록(콤마). 커스텀은 반응 형식(name:id)으로 변환.
export async function resolveReactions(dc, guildId, spec) {
  const wanted = spec.split(",").map((x) => x.trim()).filter(Boolean);
  const all = await dc.emojis(guildId);
  return wanted
    .map((w) => {
      const custom = all.find((e) => e.id === w || e.name === w);
      if (custom) return `${custom.name}:${custom.id}`;
      return /\p{Extended_Pictographic}/u.test(w) ? w : null; // 유니코드 이모지는 그대로
    })
    .filter(Boolean);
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
    const png = ls && (g.state === "live" || g.state === "final") ? await scoreboardPng(g, ls) : null; // 실패 시 텍스트 표로 대체
    const cur = found?.embeds?.[0];
    const embed = render(g, ls, env.KBO_TEAM_CODE ?? "WO", { hasImage: !!png, prevDescription: cur?.description });
    if (png) embed.image = { url: "attachment://scoreboard.png" };

    if (!found) {
      const msg = png ? await dc.postFile(ch, embed, png) : await dc.post(ch, embed);
      const reactions = await resolveReactions(dc, env.DEFAULT_GUILD_ID, env.REACTION_EMOJIS ?? "");
      for (const r of reactions) await dc.react(ch, msg.id, r); // 순서 보장
    } else if (cur.title !== embed.title || cur.description !== embed.description) {
      if (png) await dc.editFile(ch, found.id, embed, png);
      else await dc.edit(ch, found.id, embed);
    }
  }
}

