import test from "node:test";
import assert from "node:assert/strict";
import { publishNews, parseLink } from "../src/news.js";
import { commandJSON } from "../src/commands.js";

const env = { DISCORD_BOT_TOKEN: "t", DEFAULT_GUILD_ID: "g", NEWS_CHANNEL_ID: "n", REACTION_EMOJIS: "heroes,happy" };
const inter = (roles, link = "https://news.example.com/a?b=1") => ({
  application_id: "app", token: "tok", guild_id: "g", member: { roles },
  data: { options: [{ name: "링크", value: link }] },
});

function fake() {
  const calls = [];
  const fn = async (url, init = {}) => {
    const u = String(url), m = init.method ?? "GET";
    calls.push([m, u, init.body]);
    const ok = (b) => new Response(JSON.stringify(b), { status: 200 });
    if (u.endsWith("/roles")) return ok([{ id: "r1", name: "히어로니저" }, { id: "r2", name: "기타" }]);
    if (u.includes("/emojis")) return ok(["heroes", "happy"].map((n, k) => ({ name: n, id: String(k + 1) })));
    if (m === "POST") return ok({ id: "m1" });
    return new Response(m === "PUT" ? null : "{}", { status: m === "PUT" ? 204 : 200 });
  };
  return { fn, calls };
}
const lastReply = (calls) => JSON.parse(calls.filter(([m, u]) => m === "PATCH" && u.includes("@original")).at(-1)[2]).content;

test("링크 검증", () => {
  assert.equal(parseLink("javascript:alert(1)"), null);
  assert.equal(parseLink("뉴스"), null);
  assert.ok(parseLink(" https://a.com/x "));
});

test("히어로니저: 링크 게시 + 반응 이모지", async () => {
  const { fn, calls } = fake();
  await publishNews(inter(["r1"]), env, fn);
  const post = calls.find(([m, u]) => m === "POST" && u.endsWith("/channels/n/messages"));
  assert.equal(JSON.parse(post[2]).content, "https://news.example.com/a?b=1");
  assert.equal(calls.filter(([m]) => m === "PUT").length, 2);
  assert.match(lastReply(calls), /게시했어요/);
});

test("역할 없으면 거부, 게시 안 함", async () => {
  const { fn, calls } = fake();
  await publishNews(inter(["r2"]), env, fn);
  assert.ok(!calls.some(([m, u]) => m === "POST" && u.endsWith("/channels/n/messages")));
  assert.match(lastReply(calls), /히어로니저 역할만/);
});

test("커맨드 등록 JSON에 링크 옵션", () => {
  const c = commandJSON.find((x) => x.name === "게시");
  assert.equal(c.options[0].name, "링크");
  assert.equal(c.options[0].required, true);
});

import { commandMap } from "../src/commands.js";
test("/whisper: 나에게만 보이는 응답, 멘션 비활성", () => {
  const r = commandMap.get("whisper").handler({ data: { options: [{ name: "내용", value: "@everyone 혼잣말" }] } });
  assert.equal(r.type, 4);
  assert.equal(r.data.flags, 64);
  assert.equal(r.data.content, "@everyone 혼잣말");
  assert.deepEqual(r.data.allowed_mentions, { parse: [] });
});
