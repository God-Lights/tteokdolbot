import { discord } from "./discord.js";
import { resolveReactions } from "./scheduled.js";

const ROLE_NAME_DEFAULT = "히어로니저";

export function parseLink(raw) {
  try {
    const u = new URL((raw ?? "").trim());
    return u.protocol === "http:" || u.protocol === "https:" ? u.href : null;
  } catch {
    return null;
  }
}

// /게시 [링크] — 히어로니저 역할만. 뉴스 채널에 링크를 올리고 반응 이모지를 달고, 결과를 ephemeral 응답으로 수정.
export async function publishNews(i, env, fetchFn = fetch) {
  const dc = discord(env.DISCORD_BOT_TOKEN, fetchFn);
  const reply = (msg) => dc.editOriginal(i.application_id, i.token, msg);
  try {
    const guild = env.DEFAULT_GUILD_ID;
    if (i.guild_id !== guild) return await reply("이 서버에서만 사용할 수 있어요.");

    const roleName = env.POST_ROLE_NAME ?? ROLE_NAME_DEFAULT;
    const role = (await dc.roles(guild)).find((r) => r.name === roleName);
    if (!role) return await reply(`'${roleName}' 역할을 찾을 수 없어요.`);
    if (!i.member?.roles?.includes(role.id)) return await reply(`${roleName} 역할만 사용할 수 있어요.`);

    const link = parseLink(i.data.options?.find((o) => o.name === "링크")?.value);
    if (!link) return await reply("올바른 링크(http/https)를 입력해 주세요.");

    const ch = env.NEWS_CHANNEL_ID;
    const msg = await dc.postText(ch, link);
    const reactions = await resolveReactions(dc, guild, env.REACTION_EMOJIS ?? "");
    for (const r of reactions) await dc.react(ch, msg.id, r);
    await reply(`게시했어요 → https://discord.com/channels/${guild}/${ch}/${msg.id}`);
  } catch (e) {
    console.error("게시 실패", e.message);
    await reply("게시에 실패했어요. 봇 권한과 설정을 확인해 주세요.").catch(() => {});
  }
}
