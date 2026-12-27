import test from "node:test";
import assert from "node:assert/strict";
import { applyChoice, handleRoleButton, panelBody } from "../src/roles.js";
import { commandJSON } from "../src/commands.js";

const env = { DISCORD_BOT_TOKEN: "t", DEFAULT_GUILD_ID: "g", FAN_ROLE_ID: "F", NONFAN_ROLE_ID: "N" };
const click = (id, roles = []) => ({ application_id: "app", token: "tok", guild_id: "g", data: { custom_id: id }, member: { user: { id: "u1" }, roles } });
const fake = () => {
  const calls = [];
  return { calls, fn: async (url, init = {}) => { calls.push([init.method ?? "GET", String(url), init.body]); return new Response(null, { status: 204 }); } };
};

test("팬 선택: 팬 역할 부여, 기존 비팬 역할 제거", async () => {
  const { fn, calls } = fake();
  await applyChoice(click("fan:yes", ["N"]), env, fn);
  assert.ok(calls.some(([m, u]) => m === "PUT" && u.endsWith("/guilds/g/members/u1/roles/F")));
  assert.ok(calls.some(([m, u]) => m === "DELETE" && u.endsWith("/members/u1/roles/N")));
  assert.match(JSON.parse(calls.at(-1)[2]).content, /팬으로 설정/);
});

test("비팬 선택: 비팬 역할 부여, 반대 역할 없으면 제거 호출 없음", async () => {
  const { fn, calls } = fake();
  await applyChoice(click("fan:no"), env, fn);
  assert.ok(calls.some(([m, u]) => m === "PUT" && u.endsWith("/roles/N")));
  assert.ok(!calls.some(([m]) => m === "DELETE"));
});

test("다른 서버 요청은 역할을 건드리지 않음", async () => {
  const { fn, calls } = fake();
  await applyChoice({ ...click("fan:yes"), guild_id: "x" }, env, fn);
  assert.ok(!calls.some(([m]) => m === "PUT" || m === "DELETE"));
});

test("버튼은 즉시 지연 응답(ephemeral), 패널·명령 정의", () => {
  const r = handleRoleButton(click("fan:yes"), env, { waitUntil: () => {} }, async () => new Response(null, { status: 204 }));
  assert.deepEqual(r, { type: 5, data: { flags: 64 } });
  assert.deepEqual(panelBody.components[0].components.map((b) => b.custom_id), ["fan:yes", "fan:no"]);
  assert.equal(commandJSON.find((c) => c.name === "선택패널").default_member_permissions, "32");
});
