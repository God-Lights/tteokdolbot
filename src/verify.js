// Discord 인터랙션 서명(Ed25519) 검증
const hex = (s) => Uint8Array.from(s.match(/../g).map((b) => parseInt(b, 16)));

let keyPromise;
async function importKey(publicKeyHex) {
  const raw = hex(publicKeyHex);
  for (const alg of [{ name: "Ed25519" }, { name: "NODE-ED25519", namedCurve: "NODE-ED25519" }]) {
    try {
      return await crypto.subtle.importKey("raw", raw, alg, false, ["verify"]);
    } catch {}
  }
  throw new Error("Ed25519 not supported");
}

export async function verifyDiscord(request, body, publicKeyHex) {
  const sig = request.headers.get("x-signature-ed25519");
  const ts = request.headers.get("x-signature-timestamp");
  if (!sig || !ts || !publicKeyHex) return false;
  try {
    keyPromise ??= importKey(publicKeyHex);
    const key = await keyPromise;
    const alg = key.algorithm.name;
    return await crypto.subtle.verify(alg, key, hex(sig), new TextEncoder().encode(ts + body));
  } catch {
    return false;
  }
}
