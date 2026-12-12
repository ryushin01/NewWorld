# 아키텍처

결정 배경은 `docs/adr/001-expo-fsd-supabase-demo-mode.md`, 개발 절차는 `docs/DEVELOPMENT.md`, 시퀀스는 `docs/sequence-diagrams.md`에 있습니다.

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
