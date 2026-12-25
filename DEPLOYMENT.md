# 배포

세부 절차와 웹 데모 빌드 설명은 [개발 가이드](docs/DEVELOPMENT.md#배포)의 '배포'와 '웹 데모', 스토어 출시 항목은 [출시 체크리스트](docs/release-checklist.md), 장애 대응은 [운영 런북](docs/RUNBOOK.md)에 있습니다.

## 환경

| 대상        | 위치                                                     | 주소                                        | 배포 방식                                                                                       |
| ----------- | -------------------------------------------------------- | ------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| 웹 데모     | GitHub Pages(`.github/workflows/deploy-web.yml`)         | https://ryushin01.github.io/NewWorld/       | `main`에 앱 코드·에셋·설정이 바뀌어 올라오면 `pnpm run build:web`으로 만들어 배포(늘 데모 모드) |
| 어드민 데모 | 같은 워크플로가 `dist/admin/`에 넣음                     | https://ryushin01.github.io/NewWorld/admin/ | `pnpm run build:admin`(`VITE_DEMO=1`)                                                           |
| 모바일 앱   | EAS(`eas.json`의 `development`·`preview`·`production`)   | 스토어 미출시                               | `npx eas-cli@latest build --profile production --platform all` → `submit`                       |
| 서버        | Supabase 프로젝트 `newworld`(무료 플랜 한도로 일시 중지) | —                                           | 마이그레이션·함수는 손으로 올림(자동 배포 없음)                                                 |

## 환경 변수

`.env.example`의 이름만 적습니다(값은 커밋하지 않음). 앱은 `.env`가 없으면 데모 모드로 돕니다.

- `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`: 서버 연결(공개용 키, 보호는 RLS)
- `GOOGLE_MAPS_ANDROID_API_KEY`: Android 지도
- `EXPO_PUBLIC_SENTRY_DSN`: 오류 수집(선택)
- 앱 빌드(EAS)에서는 위 값을 EAS 환경 변수에 등록합니다. 웹 데모 빌드는 `.env`를 읽지 않아 비밀값이 필요 없습니다

## 배포 전 체크리스트

- [ ] `pnpm run check`(verify·web·admin·storybook)를 통과했습니다. CI(`ci.yml`)가 같은 묶음을 돌립니다
- [ ] `package.json`의 `version`, README 버전 배지, `CHANGELOG.md`(`## x.y.z - YYYY-MM-DD`), `ROADMAP.md`의 현재 버전을 맞췄습니다. 스토어 빌드 버전은 `app.config.ts`의 `version`
- [ ] 번들 예산(웹 데모 `scripts/size-limit-web/.size-limit.json`, 어드민 JS 175·CSS 70 kB)과 Lighthouse 기준을 낮추지 않았습니다
- [ ] 새 마이그레이션이 있으면 데이터가 있는 서버는 백업한 뒤 올립니다(`docs/DEVELOPMENT.md`의 백업과 복원)

## 릴리스 절차

1. 브랜치 → PR → CI 통과 → squash 병합
2. 병합 커밋 전체 SHA를 대상으로 태그·GitHub 릴리스 `vX.Y.Z`(본문은 `CHANGELOG.md`의 해당 절)
3. `deploy-web.yml` 실행이 성공했는지, 웹 데모·어드민 데모 주소가 200인지 확인
4. 서버를 쓰는 변경이면: `npx supabase db push --remote`, `npx supabase config push`, `npx supabase functions deploy <함수>`

## 롤백

- 웹 데모·어드민 데모: 문제 커밋을 `git revert`한 PR을 병합하면 `deploy-web.yml`이 다시 배포합니다(`main`에 직접 푸시하지 않음)
- 앱: 이전 EAS 빌드를 다시 제출하거나 이전 버전으로 새 빌드
- 서버: 적용한 마이그레이션은 고치거나 지우지 않고 되돌리는 새 마이그레이션을 더합니다. 데이터는 `docs/DEVELOPMENT.md`의 백업과 복원으로 되돌립니다
