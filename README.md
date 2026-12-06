# 🍡 턱돌이봇 (JUST HEROES)

Cloudflare Workers 기반 디스코드 봇 (HTTP Interactions, 슬래시 커맨드).
주소: https://tteokdolbot.officialgl.com/ · 기본 서버: `1579007913945464993`

## 설정
1. [Discord Developer Portal](https://discord.com/developers/applications)에서 앱 생성 → Application ID / Public Key / Bot Token 확보.
2. 시크릿 등록:
   ```bash
   npx wrangler secret put DISCORD_PUBLIC_KEY
   ```
3. 배포 (officialgl.com 존이 Cloudflare 계정에 있어야 커스텀 도메인 자동 연결):
   ```bash
   npm install && npm run deploy
   ```
4. Developer Portal → General Information → **Interactions Endpoint URL** = `https://tteokdolbot.officialgl.com/interactions`
5. 봇 초대: OAuth2 URL Generator → scopes `bot`, `applications.commands` → 기본 서버에 초대.
6. 슬래시 커맨드 등록 (기본 서버에 즉시 반영):
   ```bash
   DISCORD_APPLICATION_ID=... DISCORD_BOT_TOKEN=... npm run register
   ```

## 명령어 추가
`src/commands.js`의 `commands` 배열에 항목 추가 후 deploy + register.
