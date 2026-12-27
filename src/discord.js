const API = "https://discord.com/api/v10";

export function discord(token, fetchFn = fetch) {
  const call = async (method, path, body) => {
    const r = await fetchFn(API + path, {
      method,
      headers: { authorization: `Bot ${token}`, "content-type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (r.status === 429) {
      const { retry_after = 1 } = await r.json().catch(() => ({}));
      await new Promise((res) => setTimeout(res, Math.ceil(retry_after * 1000)));
      return call(method, path, body);
    }
    if (!r.ok) throw new Error(`${method} ${path} -> ${r.status} ${await r.text()}`);
    return r.status === 204 ? null : r.json();
  };
  return {
    messages: (ch, limit = 30) => call("GET", `/channels/${ch}/messages?limit=${limit}`),
    post: (ch, embed) => call("POST", `/channels/${ch}/messages`, { embeds: [embed], allowed_mentions: { parse: [] } }),
    edit: (ch, id, embed) => call("PATCH", `/channels/${ch}/messages/${id}`, { embeds: [embed] }),
    emojis: (guild) => call("GET", `/guilds/${guild}/emojis`),
    react: (ch, id, emoji) => call("PUT", `/channels/${ch}/messages/${id}/reactions/${encodeURIComponent(emoji)}/@me`),
    send: (ch, body) => call("POST", `/channels/${ch}/messages`, { allowed_mentions: { parse: [] }, ...body }),
    addRole: (guild, user, role) => call("PUT", `/guilds/${guild}/members/${user}/roles/${role}`),
    removeRole: (guild, user, role) => call("DELETE", `/guilds/${guild}/members/${user}/roles/${role}`),
    roles: (guild) => call("GET", `/guilds/${guild}/roles`),
    editOriginal: (app, token, content) =>
      call("PATCH", `/webhooks/${app}/${token}/messages/@original`, { content, allowed_mentions: { parse: [] } }),
    postText: (ch, content) => call("POST", `/channels/${ch}/messages`, { content, allowed_mentions: { parse: [] } }),
    channel: (ch) => call("GET", `/channels/${ch}`),
    putOverwrite: (ch, id, body) => call("PUT", `/channels/${ch}/permissions/${id}`, body),
  };
}
