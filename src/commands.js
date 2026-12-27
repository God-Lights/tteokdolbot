import { publishNews } from "./news.js";
import { postRolePanel } from "./roles.js";

// 슬래시 커맨드 정의 + 핸들러. 새 기능은 여기에 추가.
const EPHEMERAL = 64;
const reply = (content, flags = 0) => ({ type: 4, data: { content, flags } });
const embed = (e, flags = 0) => ({ type: 4, data: { embeds: [e], flags } });

export const commands = [
  {
    name: "핑",
    description: "턱돌이봇이 살아있는지 확인해요",
    handler: () => reply("🍡 턱돌이 출동! 퐁!"),
  },
  {
    name: "도움말",
    description: "턱돌이봇 사용법",
    handler: () =>
      embed(
        {
          title: "🍡 턱돌이봇 — JUST HEROES",
          description: commandsList(),
          color: 0xf5a623,
        },
        EPHEMERAL,
      ),
  },
  {
    name: "게시",
    description: "뉴스 링크를 일일 야구뉴스 채널에 게시해요 (히어로니저 전용)",
    options: [{ type: 3, name: "링크", description: "뉴스 링크", required: true }],
    handler: (i, env, ctx) => {
      ctx.waitUntil(publishNews(i, env)); // 3초 제한 → 지연 응답(나만 보기) 후 처리
      return { type: 5, data: { flags: EPHEMERAL } };
    },
  },
  {
    name: "선택패널",
    description: "히어로즈 팬 여부 선택 패널을 이 채널에 올려요 (서버 관리자 전용)",
    default_member_permissions: "32", // MANAGE_GUILD
    handler: (i, env, ctx) => {
      ctx.waitUntil(postRolePanel(i, env));
      return { type: 5, data: { flags: EPHEMERAL } };
    },
  },
  {
    name: "whisper",
    description: "혼잣말 - 채널에 남지 않고 나에게만 보여요",
    options: [{ type: 3, name: "내용", description: "혼잣말 내용", required: true, max_length: 2000 }],
    handler: (i) => {
      const text = i.data.options?.find((o) => o.name === "내용")?.value ?? "";
      return { type: 4, data: { content: text, flags: EPHEMERAL, allowed_mentions: { parse: [] } } };
    },
  },
  {
    name: "서버정보",
    description: "이 서버 정보를 보여줘요",
    handler: (i) =>
      embed({
        title: "JUST HEROES 서버 정보",
        fields: [
          { name: "서버 ID", value: i.guild_id ?? "DM", inline: true },
          { name: "요청자", value: `<@${(i.member?.user ?? i.user).id}>`, inline: true },
        ],
        color: 0xf5a623,
      }),
  },
];

function commandsList() {
  return commands.map((c) => `**/${c.name}** — ${c.description}`).join("\n");
}

export const commandMap = new Map(commands.map((c) => [c.name, c]));
export const commandJSON = commands.map(({ name, description, options, default_member_permissions }) => ({
  name,
  description,
  type: 1,
  ...(options && { options }),
  ...(default_member_permissions && { default_member_permissions }),
}));
