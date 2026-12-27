const API = "https://discord.com/api/v10";

export function discord(token, fetchFn = fetch) {
  const call = async (method, path, body) => {
    const isForm = typeof FormData !== "undefined" && body instanceof FormData;
    const r = await fetchFn(API + path, {
      method,
      headers: isForm ? { authorization: `Bot ${token}` } : { authorization: `Bot ${token}`, "content-type": "application/json" },
      body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
    });
    if (r.status === 429) {
      const { retry_after = 1 } = await r.json().catch(() => ({}));
      await new Promise((res) => setTimeout(res, Math.ceil(retry_after * 1000)));
      return call(method, path, body);
    }
    if (!r.ok) throw new Error(`${method} ${path} -> ${r.status} ${await r.text()}`);
    return r.status === 204 ? null : r.json();
  };
  // 임베드 + PNG 첨부(attachment://scoreboard.png). 수정 시 첨부를 새 이미지로 교체.
  const withFile = (embed, png) => {
    const form = new FormData();
    form.append("payload_json", JSON.stringify({ embeds: [embed], allowed_mentions: { parse: [] }, attachments: [{ id: 0, filename: "scoreboard.png" }] }));
    form.append("files[0]", new Blob([png], { type: "image/png" }), "scoreboard.png");
    return form;
  };
  return {
    messages: (ch, limit = 30) => call("GET", `/channels/${ch}/messages?limit=${limit}`),
    postFile: (ch, embed, png) => call("POST", `/channels/${ch}/messages`, withFile(embed, png)),
    editFile: (ch, id, embed, png) => call("PATCH", `/channels/${ch}/messages/${id}`, withFile(embed, png)),
    post: (ch, embed) => call("POST", `/channels/${ch}/messages`, { embeds: [embed], allowed_mentions: { parse: [] } }),
    edit: (ch, id, embed) => call("PATCH", `/channels/${ch}/messages/${id}`, { embeds: [embed] }),
    delete: (ch, id) => call("DELETE", `/channels/${ch}/messages/${id}`),
    emojis: (guild) => call("GET", `/guilds/${guild}/emojis`),
    react: (ch, id, emoji) => call("PUT", `/channels/${ch}/messages/${id}/reactions/${encodeURIComponent(emoji)}/@me`),
    send: (ch, body) => call("POST", `/channels/${ch}/messages`, { allowed_mentions: { parse: [] }, ...body }),
    roles: (guild) => call("GET", `/guilds/${guild}/roles`),
    editOriginal: (app, token, content) =>
      call("PATCH", `/webhooks/${app}/${token}/messages/@original`, { content, allowed_mentions: { parse: [] } }),
    postText: (ch, content) => call("POST", `/channels/${ch}/messages`, { content, allowed_mentions: { parse: [] } }),
    channel: (ch) => call("GET", `/channels/${ch}`),
    putOverwrite: (ch, id, body) => call("PUT", `/channels/${ch}/permissions/${id}`, body),
  };
}
