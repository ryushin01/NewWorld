# 운영 런북

스토어에 출시하지 않았으므로 운영 대상은 웹 데모·어드민 데모(GitHub Pages)와 일시 중지 상태의 Supabase 프로젝트입니다.

## 확인할 곳

- 웹 데모 https://ryushin01.github.io/NewWorld/ · 어드민 데모 https://ryushin01.github.io/NewWorld/admin/
- 배포·CI: GitHub Actions의 `deploy-web.yml`(배포), `ci.yml`(검사)
- 서버: Supabase 대시보드(프로젝트 `newworld`)와 Edge Function 로그
- 오류 수집: Sentry(`EXPO_PUBLIC_SENTRY_DSN`을 넣어 빌드한 앱만)

## 심각도

| 등급  | 정의                                | 목표        | 예시                         |
| ----- | ----------------------------------- | ----------- | ---------------------------- |
| SEV-1 | 웹 데모나 어드민 데모가 열리지 않음 | 즉시        | 배포 뒤 404·빈 화면          |
| SEV-2 | 주요 기능 일부 오류, 우회 가능      | 1시간       | 데모 로그인 실패, 저장 실패  |
| SEV-3 | 사소한 화면 깨짐                    | 다음 릴리스 | 특정 화면 너비의 정렬 어긋남 |

## 대응 절차

1. 두 주소가 200인지, 최근 `deploy-web.yml` 실행 시각과 발생 시각이 맞는지 확인
2. 배포 직후 문제면 수정보다 되돌리기가 먼저입니다: 문제 커밋을 `git revert`한 PR을 병합하면 다시 배포됩니다(`main`에 직접 푸시하지 않음)
3. 로컬에서 재현합니다. 웹 데모는 `EXPO_WEB_BASE_URL= pnpm run build:web && pnpm run serve:web`, 어드민은 `pnpm run admin`. 고치기 전에 실패하는 테스트를 넣습니다

## 자주 겪는 상황

- **새로고침이나 하위 경로 직접 열기가 404**: `scripts/build-web.mjs`가 `404.html`을 만들었는지 확인합니다(Pages가 없는 경로를 404.html로 받아 앱이 처리)
- **웹 데모에서 오프라인 E2E 실패**: localhost 밖 요청이 새로 생긴 경우입니다. 외부 의존을 늘렸다면 대체 방식도 함께 둡니다(`docs/DEVELOPMENT.md`의 오프라인 동작)
- **번들 예산 초과**: `pnpm run size:web`·`size:admin`. 숫자를 올리는 것은 사용자 결정이 필요합니다(`scripts/size-limit-web/.size-limit.json`)
- **시각 회귀 실패**: 기준 이미지는 Linux 기준입니다. CI 실패 기록의 이미지나 Playwright Docker로 다시 만듭니다(`docs/DEVELOPMENT.md`의 시각 회귀)
- **Supabase 연결 실패**: 프로젝트가 일시 중지 상태입니다(무료 플랜 활성 프로젝트 한도). 앱은 `.env` 없이 데모 모드로 동작합니다. 다시 켜는 순서는 `docs/DEVELOPMENT.md`의 서버 준비·서버 적용 현황·백업과 복원
- **`pnpm install`에서 새 패키지가 안 받아짐**: 공개된 지 하루가 안 된 패키지는 설치되지 않습니다(`minimumReleaseAge`). 하루 뒤 다시 실행합니다
- **패치(`patches/`) 적용 실패**: 패치는 정확한 버전에만 걸립니다. 패키지를 올렸으면 패치를 다시 만들거나 지웁니다

## 사후 분석

SEV-1·2는 복구 뒤 48시간 안에 발생·복구 시각, 근본 원인, 재발 방지(테스트·린트·CI 보강)를 PR 본문과 `CHANGELOG.md`에 남깁니다.
