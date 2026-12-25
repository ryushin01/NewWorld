# 아키텍처

결정 배경은 [ADR 001](adr/001-expo-fsd-supabase-demo-mode.md), 개발 절차는 [개발 가이드](DEVELOPMENT.md), 시퀀스는 [시퀀스 다이어그램](sequence-diagrams.md), 서버 함수는 [API](API.md)에 있습니다.

## 구성

| 위치          | 역할                                                                                              |
| ------------- | ------------------------------------------------------------------------------------------------- |
| `src/`        | 모바일 앱(Expo SDK 58, React Native 0.88, Expo Router, Tamagui 3). 웹 데모는 이 앱의 웹 빌드      |
| `apps/admin/` | 운영 어드민 웹(Vite + React, 자체 FSD, 해시 라우팅). 앱 카탈로그를 `@catalog/*`로 시드에 씀       |
| `supabase/`   | 서버 원본: 마이그레이션, RLS, 버킷 정책, 인증 설정(`config.toml`), Edge Function, 시드, 권한 시험 |
| `e2e/`        | 웹 데모(Playwright + axe)·Storybook·로컬 서버 E2E와 iOS Maestro                                   |
| `scripts/`    | `check.mjs`(CI와 같은 검사), 웹 빌드·서빙, 에셋·시드 생성, 번들 예산                              |

## 앱 코드 구조

FSD(`src/_app → src/_pages → widgets → features → entities → shared`). `src/app/`은 Expo Router 경로이고 `src/_pages`를 다시 내보내기만 합니다. 서버 상태는 TanStack Query(저장소에 보관해 오프라인에서도 보임), 클라이언트 상태는 Zustand, 폼은 React Hook Form + Zod입니다.

### 화면 경로

`src/_app/root-layout.tsx`의 `Stack.Protected`가 로그인하지 않으면 `/sign-in`으로, 로그인했으면 로그인·가입·복구 화면 대신 `/`로 보냅니다. 화면 제목은 각 페이지의 `Header`입니다.

| 경로                                                    | 페이지 슬라이스                                  | 화면                                                                        |
| ------------------------------------------------------- | ------------------------------------------------ | --------------------------------------------------------------------------- |
| `/`(탭 실존)·`/fantasy`(탭 환상)                        | `world`                                          | 실존·환상 여행지 목록                                                       |
| `/map`(탭 지도)                                         | `map`                                            | 지도                                                                        |
| `/records`(탭 기록)                                     | `records`                                        | 여행 기록                                                                   |
| `/my`(탭 MY)                                            | `account`                                        | MY                                                                          |
| `/destination/[id]`                                     | `destination`                                    | 여행지 상세                                                                 |
| `/courses`·`/timeline`·`/passport`                      | `courses`·`timeline`·`passport`                  | 전설의 현장 코스·시대순 연대표·여행 여권                                    |
| `/trips`·`/trip/new`·`/trip/[id]`·`/trip/[id]/edit`     | `trips`·`trip-editor`·`trip-detail`              | 내 여정·새 여정·여정·여정 수정                                              |
| `/places`·`/place/new`·`/place/[id]`·`/place/[id]/edit` | `places`·`place-new`·`place-detail`·`place-edit` | 내 여행지·새 장소·장소·장소 수정                                            |
| `/record/new`·`/record/[id]`·`/record/[id]/edit`        | `record-editor`·`record-detail`                  | 새 기록·기록·기록 수정                                                      |
| `/search`·`/map-pick`                                   | `search`·`map-pick`                              | 검색·지도에서 설정                                                          |
| `/checklist`·`/stats`·`/sync`                           | `checklist`·`stats`·`sync`                       | 여행 체크리스트·통계·동기화                                                 |
| `/profile-edit`·`/password`·`/recovery-code`            | `profile-edit`·`auth`                            | 프로필 편집·비밀번호 변경·복구 코드 다시 발급                               |
| `/sign-in`·`/sign-up`·`/recover`                        | `auth`                                           | 로그인·회원가입·복구 코드로 재설정(로그인 전만)                             |
| `/storybook`                                            | —                                                | `EXPO_PUBLIC_STORYBOOK_ENABLED=true`일 때만 컴포넌트 카탈로그, 아니면 `/`로 |

## 데이터 흐름

```
앱/웹 ──(EXPO_PUBLIC_SUPABASE_* 있음)──▶ Supabase(Auth, Postgres+RLS, Storage, Edge Function)
  │
  └─(없음 = 데모 모드)──▶ 가상 데이터(카탈로그·뱃지·ryushin0 마스터) + 기기 저장(MMKV/브라우저 저장소)
```

- 카탈로그·뱃지(`src/entities/destination/model`), 마스터(`src/shared/api/demo-master.ts`), 어드민 목데이터(`apps/admin/src/shared/api/demo/seed.ts`)가 한 원천이고, 바꾸면 `pnpm run db:seed:export`로 `supabase/seed/admin-demo.sql`을 다시 만듭니다
- 장소 검색·역지오코딩은 Edge Function `place-search`가 OpenStreetMap 기반 Photon을 호출합니다(키 없음)
- 오프라인: 데모 모드는 서버·CDN 없이 돌고, 웹 데모 E2E가 localhost 밖 요청을 막은 채 모든 화면을 검사합니다(`docs/DEVELOPMENT.md`의 오프라인 동작)

## 빌드·배포 구성

- 앱: EAS(`eas.json`의 `development`·`preview`·`production`)
- 웹 데모와 어드민 데모: `.github/workflows/deploy-web.yml`이 GitHub Pages(`/NewWorld/`, `/NewWorld/admin/`)에 배포
- CI: `.github/workflows/ci.yml`의 `verify`·`web-offline`·`admin-web`·`storybook`이 `pnpm run check <묶음>`을 부름
