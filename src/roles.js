import { discord } from "./discord.js";

// 패널: 버튼 2개. custom_id = fan:yes / fan:no
export const panelBody = {
  embeds: [
    {
      title: "JUST HEROES에 오신 것을 환영합니다",
      description: "히어로즈 팬이신가요? 아래 버튼으로 선택해 주세요.\n나중에 다시 눌러서 바꿀 수 있어요.",
      color: 0x570a1c,
    },
  ],
  components: [
    {
      type: 1,
      components: [
        { type: 2, style: 1, label: "히어로즈 팬입니다", custom_id: "fan:yes" },
        { type: 2, style: 2, label: "히어로즈 팬이 아닙니다", custom_id: "fan:no" },
      ],
    },
  ],
};

// /선택패널: 명령을 실행한 채널에 패널 게시
export async function postRolePanel(i, env, fetchFn = fetch) {
  const dc = discord(env.DISCORD_BOT_TOKEN, fetchFn);
  try {
    await dc.send(i.channel_id, panelBody);
    await dc.editOriginal(i.application_id, i.token, "패널을 올렸어요.");
  } catch (e) {
    console.error("패널 게시 실패", e.message);
    await dc.editOriginal(i.application_id, i.token, "패널 게시에 실패했어요. 봇의 채널 권한을 확인해 주세요.").catch(() => {});
  }
}

// 버튼 클릭: 선택한 역할 부여 + 반대 역할 제거. 3초 제한 때문에 지연 응답(나만 보기) 후 처리.
export function handleRoleButton(i, env, ctx, fetchFn = fetch) {
  ctx.waitUntil(applyChoice(i, env, fetchFn));
  return { type: 5, data: { flags: 64 } };
}

export async function applyChoice(i, env, fetchFn = fetch) {
  const dc = discord(env.DISCORD_BOT_TOKEN, fetchFn);
  const fan = i.data.custom_id === "fan:yes";
  const [add, drop] = fan ? [env.FAN_ROLE_ID, env.NONFAN_ROLE_ID] : [env.NONFAN_ROLE_ID, env.FAN_ROLE_ID];
  const user = i.member?.user?.id;
  try {
    if (!user || i.guild_id !== env.DEFAULT_GUILD_ID) throw new Error("서버 밖 요청");
    await dc.addRole(i.guild_id, user, add);
    if (i.member.roles?.includes(drop)) await dc.removeRole(i.guild_id, user, drop);
    await dc.editOriginal(i.application_id, i.token, fan ? "히어로즈 팬으로 설정했어요." : "히어로즈 팬이 아닌 것으로 설정했어요.");
  } catch (e) {
    console.error("역할 부여 실패", e.message);
    await dc.editOriginal(i.application_id, i.token, "역할 설정에 실패했어요. 운영진에게 문의해 주세요.").catch(() => {});
  }
}
