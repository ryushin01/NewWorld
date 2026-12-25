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
4. 서버를 쓰는 변경이면 대표 승인을 받고 [서버·DB 변경](#서버db-변경supabase)대로 손으로 적용

## 서버·DB 변경(Supabase)

**`supabase/`(마이그레이션·함수·`config.toml`·시드)를 바꾸는 PR은 배포 전 대표 승인 대상입니다.** PR 본문에 무엇이 바뀌는지, 지워지는 데이터가 있는지, 되돌리는 방법을 적습니다. 아래 "운영에 적용" 명령은 PR 승인과 별개로, 돌리기 직전에 한 번 더 승인을 받습니다.

병합해도 운영 서버는 바뀌지 않습니다. 워크플로(`ci.yml`·`deploy-web.yml`)에는 Supabase 명령이 없고, 적용은 늘 손으로 합니다. 지금 서버는 일시 중지 상태이며 어디까지 적용됐는지는 [서버 적용 현황](docs/DEVELOPMENT.md#서버-적용-현황)에 있습니다.

### 마이그레이션 만들기

1. `npx supabase migration new <이름>`으로 `supabase/migrations/<시각>_<이름>.sql`을 만들고 SQL을 씁니다. 파일 이름의 시각은 마지막 파일보다 뒤여야 합니다. 이미 있는 파일은 고치지 않습니다.
2. 새 표에는 RLS 정책을, 입력 길이 상한을 바꾸면 앱의 `LIMITS`를 함께 고칩니다.
3. `pnpm run test:db`로 모든 마이그레이션과 시드를 PGlite에 적용해 RLS·제약·시드를 검사합니다. 함수를 고쳤으면 `pnpm run typecheck:functions`도 돌립니다.

### 적용 전 확인

- [ ] 대표 승인을 받았습니다
- [ ] 연결된 프로젝트가 맞습니다(`npx supabase migration list --remote`가 보여 주는 대상 이름과 REMOTE 열)
- [ ] `npx supabase db push --remote --dry-run`에 올릴 파일만 나옵니다
- [ ] 데이터가 있는 서버면 [백업](docs/DEVELOPMENT.md#백업과-복원)을 받고 날짜·보관 위치·마지막 마이그레이션을 적었습니다
- [ ] 칸·표를 지우거나 값을 바꾸는 SQL이 있으면 무엇이 사라지는지 승인 요청에 적었습니다(`20261108000000_ruins_travel.sql`이 그런 예)

### 운영에 적용

```bash
npx supabase link --project-ref <프로젝트 ID>
npx supabase db push --remote                 # 마이그레이션(--remote가 없으면 로컬 DB에 적용)
npx supabase config push                      # 인증 설정을 바꿨을 때만
npx supabase functions deploy <함수>          # 함수를 바꿨을 때만, 마이그레이션 뒤에
npx supabase migration list --remote          # REMOTE 열이 채워졌는지 확인
```

적용을 마치면 [서버 적용 현황](docs/DEVELOPMENT.md#서버-적용-현황)을 고칩니다. 일시 중지한 서버를 다시 켤 때의 전체 순서는 [Supabase를 다시 켤 때](docs/supabase-restore.md)입니다.

### 되돌리는 방법

되돌리기용(down) 마이그레이션은 없습니다. **앞으로 고칩니다.**

1. 스키마가 문제면 적용한 파일은 그대로 두고, 바로잡는 새 마이그레이션을 더해 같은 절차(승인 → 적용)로 올립니다.
2. 함수가 문제면 `git revert`한 PR을 병합한 뒤 `npx supabase functions deploy <함수>`를 다시 돌립니다. 옛 함수가 새 스키마에서도 도는지 먼저 봅니다.
3. 데이터가 지워졌으면 새 마이그레이션으로 되살릴 수 없습니다. 백업을 [새 프로젝트에 되돌리기](docs/DEVELOPMENT.md#되돌리기-새-프로젝트) 순서로 넣습니다. 이 순서는 실제로 해 본 적이 없습니다.

## 롤백

- 웹 데모·어드민 데모: 문제 커밋을 `git revert`한 PR을 병합하면 `deploy-web.yml`이 다시 배포합니다(`main`에 직접 푸시하지 않음)
- 앱: 이전 EAS 빌드를 다시 제출하거나 이전 버전으로 새 빌드
- 서버: 위 [되돌리는 방법](#되돌리는-방법)대로 합니다
