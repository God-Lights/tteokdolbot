// 사용: DISCORD_APPLICATION_ID=... DISCORD_BOT_TOKEN=... node scripts/register.mjs [guildId|global]
import { commandJSON } from "../src/commands.js";

const { DISCORD_APPLICATION_ID: app, DISCORD_BOT_TOKEN: token } = process.env;
const target = process.argv[2] ?? "1579007913945464993";
if (!app || !token) throw new Error("DISCORD_APPLICATION_ID, DISCORD_BOT_TOKEN 필요");

const path = target === "global" ? "" : `/guilds/${target}`;
const res = await fetch(`https://discord.com/api/v10/applications/${app}${path}/commands`, {
  method: "PUT",
  headers: { authorization: `Bot ${token}`, "content-type": "application/json" },
  body: JSON.stringify(commandJSON),
});
console.log(res.status, await res.text());
process.exit(res.ok ? 0 : 1);
