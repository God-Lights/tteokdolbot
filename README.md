# 🍡 턱돌이봇 (JUST HEROES)

Cloudflare Workers 기반 디스코드 봇 (HTTP Interactions, 슬래시 커맨드).
주소: https://tteokdolbot.officialgl.com/ · 기본 서버: `1579007913945464993`

## 배포 (GitHub Actions)
`main`에 푸시하면 `.github/workflows/deploy.yml`이 테스트 → Worker 배포 → 시크릿 동기화 → 슬래시 커맨드 등록을 수행합니다.

GitHub → Settings → Secrets and variables → Actions에 등록:

| 시크릿 | 출처 |
|---|---|
| `CLOUDFLARE_API_TOKEN` | Cloudflare "Edit Cloudflare Workers" 템플릿 토큰 (+ 존 DNS 편집 권한: 커스텀 도메인용) |
| `CLOUDFLARE_ACCOUNT_ID` | Cloudflare 대시보드 |
| `DISCORD_APPLICATION_ID` | Developer Portal → General Information |
| `DISCORD_PUBLIC_KEY` | 동일 |
| `DISCORD_BOT_TOKEN` | Developer Portal → Bot |

최초 1회 수동 설정:
1. Developer Portal → **Interactions Endpoint URL** = `https://tteokdolbot.officialgl.com/interactions` (첫 배포 후)
2. 봇 초대: scopes `bot`, `applications.commands` → 기본 서버(`1579007913945464993`).

## 명령어 추가
`src/commands.js`의 `commands` 배열에 항목 추가 후 deploy + register.
