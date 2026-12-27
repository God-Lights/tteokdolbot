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

## 자동 KBO 뉴스 (일일 야구뉴스 채널)
매일 KST 09:00 / 12:00 / 19:00(Cron `0 0,3,10 * * *`, UTC)에 구글 뉴스 RSS(키 불필요)에서 "키움 히어로즈"(최대 3건)와 "KBO"(최대 5건) 최근 24시간 기사를 모아 요약 임베드 1개로 게시하고 `REACTION_EMOJIS` 반응을 단다. 채널의 최근 봇 게시물과 비교해 이미 올린 기사·같은 제목은 제외하고, 새 기사가 없으면 게시하지 않는다.
- 네이버는 검색 API 키, 다음은 공식 API가 없어 현재는 구글 뉴스만 사용. 소스는 `src/newsfeed.js`의 `SECTIONS`/`fetchNews`에서 추가.
- 수동 게시는 `/게시 [링크]` 그대로 사용 가능.

## 경기 진행 검증 기록
2025 시즌 전 경기 조회로 확인: `GAME_STATE_SC` 3 = 종료, 4 = 취소(`CANCEL_SC_ID` 1 우천취소 / 6 그라운드사정 / 99 기타). 경기 전·진행 중 코드는 비시즌이라 관측하지 못해, 시작 시각과 이닝·점수 유무로 판정한다. 시즌 첫 경기 날 실제 진행 중 응답을 확인해야 한다(`test/lifecycle.test.js`가 경기 전 → 진행 → 종료 흐름을 시뮬레이션).

## 가짜 경기 시뮬레이션 (Actions > Simulate game)
가짜 경기 데이터(경기 전 → 1~9회 진행 → 종료)로 실제 봇 코드를 돌려 지정한 디스코드 채널에서 메시지가 만들어지고 편집되고 마무리되는지 검증한다. KBO 호출만 가짜이고 디스코드 호출·이모지는 실제. 입력: `channel_id`(테스트 채널 권장), `delay_sec`, `cleanup`(끝나면 메시지 삭제). 단계별 결과가 로그에 OK/FAIL로 남고 하나라도 실패하면 워크플로가 실패한다. 로컬: `DISCORD_BOT_TOKEN=... SIM_CHANNEL_ID=... node scripts/simulate-game.mjs`.

## 스코어보드 이미지 + 문자중계
진행 중/종료 메시지는 텍스트 표 대신 **스코어보드 PNG**를 첨부한다(`src/image.js`: SVG를 resvg-wasm으로 렌더, 폰트는 팀 이름·라벨 글자만 담은 Noto Sans KR 서브셋 `src/vendor/`, OFL). 렌더에 실패하면 기존 텍스트 표로 대체한다.
- 진행 중: 이닝/아웃/스코어 헤더 + 현재 타자·투수 + **문자중계** 로그(최신순 10줄, 이전 게시물의 로그를 이어받아 이닝 변경·득점·아웃·타자 교체를 줄로 추가). 1분 폴링 기준이라 투구 단위 중계는 아님.
- 종료: 스코어보드 이미지 + 최종 스코어 + 승/패/세 투수만 남김.
- 팀 이름 글자가 서브셋에 없으면 이미지에서 빠지므로, KBO 10개 구단 약칭 외 이름을 쓰려면 `src/vendor` 폰트 서브셋을 다시 만들어야 함.
- 현재 타자/투수 필드(`T_P_NM`/`B_P_NM`)의 진행 중 의미는 비시즌이라 미검증(시즌 첫 경기에서 확인).
