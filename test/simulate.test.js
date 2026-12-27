import test from "node:test";
import assert from "node:assert/strict";
import { simulate } from "../scripts/simulate-game.mjs";
import { bodyOf } from "./helpers.js";

// 디스코드 채널 상태를 가진 가짜 서버로 시뮬레이션 스크립트 자체를 검증
test("시뮬레이션 전 단계 통과, 메시지 1개 유지 후 정리(삭제)", async () => {
  const channel = [];
  const logs = [];
  const files = new Map();
  let n = 0;
  const fn = async (url, init = {}) => {
    const u = String(url), m = init.method ?? "GET";
    const ok = (b) => new Response(JSON.stringify(b), { status: 200 });
    if (u.startsWith("https://cdn.test/")) return new Response(files.get(u), { status: 200 });
    if (u.includes("/emojis")) return ok([{ name: "heroes", id: "1" }]);
    if (u.includes("/messages?")) return ok([...channel].reverse());
    if (m === "POST" && u.endsWith("/channels/c/messages")) {
      const b = bodyOf(init);
      const msg = { id: String(100 + channel.length), author: { bot: true }, embeds: b.embeds, attachments: [] };
      if (b.file) { msg.attachments = [{ url: `https://cdn.test/${msg.id}/${++n}.png` }]; files.set(msg.attachments[0].url, new Uint8Array(await b.file.arrayBuffer())); }
      channel.push(msg); return ok(msg);
    }
    if (m === "PATCH") {
      const b = bodyOf(init); const t = channel.find((x) => u.endsWith(`/messages/${x.id}`)); t.embeds = b.embeds;
      if (b.file) { t.attachments = [{ url: `https://cdn.test/${t.id}/${++n}.png` }]; files.set(t.attachments[0].url, new Uint8Array(await b.file.arrayBuffer())); }
      return ok({});
    }
    if (m === "DELETE") { channel.splice(0, channel.length); return new Response(null, { status: 204 }); }
    return new Response(null, { status: 204 });
  };
  const env = { DISCORD_BOT_TOKEN: "t", KIWOOM_CHANNEL_ID: "c", DEFAULT_GUILD_ID: "g", REACTION_EMOJIS: "heroes,👍,👎" };
  await simulate({ env, fetchFn: fn, delayMs: 0, cleanup: true, log: (l) => logs.push(l) });
  assert.equal(logs.filter((l) => l.startsWith("OK")).length, 19); // (경기 전 + 진행 7 + 종료) + 이미지 8 + 확인 2
  assert.ok(!logs.some((l) => l.startsWith("FAIL")));
  assert.equal(channel.length, 0); // cleanup
});
