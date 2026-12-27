import { verifyDiscord } from "./verify.js";
import { commandMap } from "./commands.js";
import { runScoreboard } from "./scheduled.js";
import { runNewsDigest, NEWS_CRON } from "./newsfeed.js";

const json = (obj, init) =>
  new Response(JSON.stringify(obj), {
    ...init,
    headers: { "content-type": "application/json" },
  });

const page = `<!doctype html><html lang="ko"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>턱돌이봇 · JUST HEROES</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#1e1f22;color:#f2f3f5;font-family:system-ui,sans-serif;text-align:center}
h1{font-size:2.5rem;margin:.2em}p{color:#b5bac1}</style>
<div><div style="font-size:4rem">🍡</div><h1>턱돌이봇</h1><p>JUST HEROES 디스코드 봇</p></div></html>`;

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (request.method === "GET") {
      if (url.pathname === "/health")
        return json({ ok: true, publicKeyPrefix: (env.DISCORD_PUBLIC_KEY ?? "").trim().slice(0, 8), publicKeyOk: /^[0-9a-f]{64}$/i.test((env.DISCORD_PUBLIC_KEY ?? "").trim()), botToken: !!env.DISCORD_BOT_TOKEN });
      return new Response(page, { headers: { "content-type": "text/html;charset=utf-8" } });
    }

    // Discord Interactions Endpoint URL: https://tteokdolbot.officialgl.com/interactions
    if (request.method === "POST" && url.pathname === "/interactions") {
      const body = await request.text();
      if (!(await verifyDiscord(request, body, env.DISCORD_PUBLIC_KEY))) {
        console.log("interactions: 서명 검증 실패", {
          hasSig: !!request.headers.get("x-signature-ed25519"),
          hasTs: !!request.headers.get("x-signature-timestamp"),
          keyPrefix: (env.DISCORD_PUBLIC_KEY ?? "").trim().slice(0, 8),
          ua: request.headers.get("user-agent"),
        });
        return new Response("invalid signature", { status: 401 });
      }
      console.log("interactions: 검증 통과");
      const i = JSON.parse(body);
      if (i.type === 1) return json({ type: 1 }); // PING
      if (i.type === 2) {
        const cmd = commandMap.get(i.data.name);
        if (cmd) return json(await cmd.handler(i, env, ctx));
        return json({ type: 4, data: { content: "알 수 없는 명령이에요.", flags: 64 } });
      }
      return new Response("unsupported", { status: 400 });
    }

    return new Response("Not found", { status: 404 });
  },
  // Cron: 매분 키움 경기 상태, KST 9/12/19시 KBO 뉴스
  async scheduled(event, env, ctx) {
    if (event.cron === NEWS_CRON) ctx.waitUntil(runNewsDigest(env, { now: new Date(event.scheduledTime) }));
    else ctx.waitUntil(runScoreboard(env));
  },
};
