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

## 키움 경기 채널
채널 `1579015347426562229`에 키움 경기당 메시지 1개를 만들고 매분(Cron) 편집합니다. 종료 시 스코어보드·최종 스코어·승패 투수만 남기고 더 이상 수정하지 않습니다.
- 반응 이모지: `wrangler.toml`의 `REACTION_EMOJIS`(서버 커스텀 이모지 이름 또는 ID, 순서대로). 봇이 직접 달고, 배포 시 `scripts/setup-channel.mjs`가 @everyone의 "반응 추가" 권한을 거부해 기존 이모지 클릭만 가능하게 합니다(봇에 채널 권한 관리 필요).
- 데이터: KBO 공식 사이트 게임센터 내부 JSON(`src/kbo.js`, 비공식·구조 변경 시 이 파일만 수정). 구조가 바뀌면 이 파일만 수정.

## 채널 권한 (봇 전용)
`scripts/setup-channel.mjs`가 배포 때마다 키움 경기 채널과 일일 야구뉴스 채널(`1579030313483370590`)에 적용: `@everyone`은 글쓰기·스레드·반응 추가 불가(기존 이모지 클릭만 가능), 봇만 글쓰기·반응 추가. 관리자 권한이나 채널별 역할 예외가 있으면 그 사용자는 제한을 우회할 수 있음.

## /게시 [링크]
`히어로니저` 역할만 사용 가능(역할 이름은 `POST_ROLE_NAME`로 변경). 일일 야구뉴스 채널(`NEWS_CHANNEL_ID`)에 링크를 올리고 `REACTION_EMOJIS` 반응을 답니다. 배포 시 커맨드가 자동 재등록됩니다.

## /whisper [내용]
혼잣말. 응답이 ephemeral(나에게만 보임)이라 채널에 남지 않고 다른 사람에게는 명령 사용 흔적도 보이지 않음. 내용은 서버에 저장·로깅하지 않음.

## 히어로즈 팬 선택 (역할 부여)
Gateway 없이 동작하는 구조라 "입장 감지" 대신 **버튼 패널**을 쓴다. 환영 채널에서 서버 관리자가 `/선택패널`을 실행하면 패널이 올라가고, 버튼을 누르면 팬 `FAN_ROLE_ID` / 비팬 `NONFAN_ROLE_ID` 역할이 부여된다(반대 역할은 제거, 다시 눌러 변경 가능).
- 봇에 "역할 관리" 권한이 필요하고, 봇의 역할이 두 대상 역할보다 위에 있어야 함.
- 신규 입장자가 패널을 볼 수 있어야 하므로, 환영 채널은 `@everyone`이 볼 수 있게 두고 나머지 채널은 두 역할에만 열어두면 선택 전에는 다른 채널이 안 보임(서버 권한 설정은 직접 해야 함).
