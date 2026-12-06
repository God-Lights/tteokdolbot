// 봇 전용 쓰기 채널 설정:
//  - @everyone: 글쓰기·스레드·반응 추가 거부 (기존에 달린 이모지 클릭은 가능)
//  - 봇: 글쓰기·임베드·반응 추가 허용
// 사용: DISCORD_APPLICATION_ID, DISCORD_BOT_TOKEN, (선택) LOCKED_CHANNEL_IDS=콤마, DEFAULT_GUILD_ID
import { discord } from "../src/discord.js";

const bit = (n) => 1n << BigInt(n);
const VIEW = bit(10), SEND = bit(11), EMBED = bit(14), HISTORY = bit(16), REACT = bit(6);
const THREADS = bit(34) | bit(35) | bit(38); // 공개/비공개 스레드 생성, 스레드에서 글쓰기
const EVERYONE_DENY = SEND | REACT | THREADS;
const BOT_ALLOW = VIEW | SEND | EMBED | HISTORY | REACT;

const guild = process.env.DEFAULT_GUILD_ID ?? "1579007913945464993";
// 1579015347426562229: 키움 경기, 1579030313483370590: 일일 야구뉴스
const channels = (process.env.LOCKED_CHANNEL_IDS ?? "1579015347426562229,1579030313483370590").split(",").map((s) => s.trim());
const app = process.env.DISCORD_APPLICATION_ID; // 봇 유저 ID == 애플리케이션 ID
const dc = discord(process.env.DISCORD_BOT_TOKEN);

let failed = 0;
for (const ch of channels) {
  try {
    const channel = await dc.channel(ch);
    const ow = (id) => channel.permission_overwrites?.find((o) => String(o.id) === String(id));
    const ev = ow(guild);
    await dc.putOverwrite(ch, guild, {
      type: 0,
      allow: String(BigInt(ev?.allow ?? 0) & ~EVERYONE_DENY),
      deny: String(BigInt(ev?.deny ?? 0) | EVERYONE_DENY),
    });
    const bot = ow(app);
    await dc.putOverwrite(ch, app, {
      type: 1,
      allow: String(BigInt(bot?.allow ?? 0) | BOT_ALLOW),
      deny: String(BigInt(bot?.deny ?? 0) & ~BOT_ALLOW),
    });
    console.log(`${ch}: 권한 설정 완료`);
  } catch (e) {
    failed++;
    console.error(`${ch}: 실패 — ${e.message}`);
  }
}
process.exit(failed ? 1 : 0);
