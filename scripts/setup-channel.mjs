// 키움 채널: @everyone의 "반응 추가" 권한만 거부(기존 이모지 클릭은 가능). 봇은 예외로 허용.
// 사용: DISCORD_APPLICATION_ID, DISCORD_BOT_TOKEN, (선택) KIWOOM_CHANNEL_ID, DEFAULT_GUILD_ID
import { discord } from "../src/discord.js";

const ADD_REACTIONS = 1n << 6n;
const guild = process.env.DEFAULT_GUILD_ID ?? "1579007913945464993";
const ch = process.env.KIWOOM_CHANNEL_ID ?? "1579015347426562229";
const dc = discord(process.env.DISCORD_BOT_TOKEN);

const channel = await dc.channel(ch);
const ow = (id) => channel.permission_overwrites?.find((o) => String(o.id) === String(id));

const ev = ow(guild);
await dc.putOverwrite(ch, guild, {
  type: 0,
  allow: String(BigInt(ev?.allow ?? 0) & ~ADD_REACTIONS),
  deny: String(BigInt(ev?.deny ?? 0) | ADD_REACTIONS),
});

const app = process.env.DISCORD_APPLICATION_ID; // 봇 유저 ID == 애플리케이션 ID
const bot = ow(app);
await dc.putOverwrite(ch, app, {
  type: 1,
  allow: String(BigInt(bot?.allow ?? 0) | ADD_REACTIONS),
  deny: String(BigInt(bot?.deny ?? 0) & ~ADD_REACTIONS),
});
console.log("채널 권한 설정 완료");
