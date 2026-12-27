// 뉴스 요약을 지금 한 번 게시 (수동 실행용). wrangler.toml의 [vars]를 설정으로 사용.
// 사용: DISCORD_BOT_TOKEN=... node scripts/post-news.mjs
import { readFileSync } from "node:fs";
import { runNewsDigest } from "../src/newsfeed.js";

const toml = readFileSync(new URL("../wrangler.toml", import.meta.url), "utf8");
const vars = Object.fromEntries([...toml.matchAll(/^([A-Z_]+)\s*=\s*"([^"]*)"/gm)].map((m) => [m[1], m[2]]));
const env = { ...vars, DISCORD_BOT_TOKEN: process.env.DISCORD_BOT_TOKEN };
if (!env.DISCORD_BOT_TOKEN) throw new Error("DISCORD_BOT_TOKEN 필요");

await runNewsDigest(env);
console.log("완료 (새 기사가 없으면 게시하지 않음)");
