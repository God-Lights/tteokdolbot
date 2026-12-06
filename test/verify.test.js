import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";

test("서명 없는 POST는 401", async () => {
  const r = await worker.fetch(new Request("https://x/interactions", { method: "POST", body: "{}" }), {});
  assert.equal(r.status, 401);
});

test("유효한 서명의 PING에 PONG", async () => {
  const { publicKey, privateKey } = await crypto.subtle.generateKey("Ed25519", true, ["sign", "verify"]);
  const pub = Buffer.from(await crypto.subtle.exportKey("raw", publicKey)).toString("hex");
  const ts = "123", body = JSON.stringify({ type: 1 });
  const sig = Buffer.from(await crypto.subtle.sign("Ed25519", privateKey, new TextEncoder().encode(ts + body))).toString("hex");
  const r = await worker.fetch(
    new Request("https://x/interactions", { method: "POST", body, headers: { "x-signature-ed25519": sig, "x-signature-timestamp": ts } }),
    { DISCORD_PUBLIC_KEY: pub },
  );
  assert.deepEqual(await r.json(), { type: 1 });
});

test("GET / 랜딩 페이지", async () => {
  const r = await worker.fetch(new Request("https://x/"), {});
  assert.match(await r.text(), /턱돌이봇/);
});
