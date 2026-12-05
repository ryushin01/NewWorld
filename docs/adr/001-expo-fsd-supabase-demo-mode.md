# ADR-001: Expo Router + FSD 앱, Supabase 서버, `.env` 없이 도는 데모 모드

- 상태: 승인됨
- 작성일: 2026-11-06

## 배경

NewWorld는 iOS·Android 앱입니다. 그런데 포트폴리오로서 서버나 `.env`가 없어도, 인터넷이 끊겨도 앱과 웹 데모가 비거나 깨지면 안 됩니다. Supabase 무료 프로젝트는 일시 중지될 수 있습니다.

## 검토한 대안

1. 서버(Supabase)가 반드시 있어야 동작하는 앱
2. 서버 없이 기기 안 데이터만 쓰는 앱
3. Supabase가 있으면 서버를, 없으면 가상 데이터 데모 모드를 쓰는 앱

## 결정

3번. `EXPO_PUBLIC_SUPABASE_URL`·`EXPO_PUBLIC_SUPABASE_ANON_KEY`가 없으면 데모 모드(가상 데이터, 기기 저장)로 돌고, 웹 데모(GitHub Pages)는 `scripts/build-web.mjs`가 Supabase 값을 지워 늘 데모 모드로 만듭니다. 운영 어드민(`apps/admin`)도 `VITE_DEMO=1`이거나 Supabase 값이 없으면 데모 모드입니다.

- 앱: Expo(SDK 58, React Native), Expo Router(`src/app`은 `src/_pages`를 다시 내보내기만), Tamagui, TanStack Query, Zustand, React Hook Form + Zod, FSD(`_app → _pages → widgets → features → entities → shared`)
- 서버: Supabase(Postgres + RLS, 비공개 버킷, Edge Function `place-search`·`delete-account`·`recover-account`). 서버 원본은 `supabase/`

## 이유

- 데모와 웹 배포에 비밀값이 필요 없고 서버가 꺼져도 화면이 뜹니다
- RLS로 본인 데이터만 접근하게 하고, 마이그레이션과 시드를 PGlite로 시험(`pnpm run test:db`)할 수 있습니다
- 카탈로그·뱃지·마스터 목데이터가 한 원천(`src/entities/destination/model`, `demo-master.ts`)에서 나와 앱·어드민·시드가 어긋나지 않습니다

## 결과와 주의

- 데모 모드와 서버 모드가 같은 화면을 쓰므로 둘 다 검사합니다(웹 데모 오프라인 E2E, `test:db`, 어드민 E2E)
- Expo는 SDK마다 변경이 커서 Expo API를 건드리기 전에 해당 SDK 문서를 확인합니다(`AGENTS.md`)
- `ios/`·`android/`는 생성 폴더이며 `app.config.ts`와 config plugin으로만 설정합니다
- 마이그레이션은 자동 적용되지 않고 `npx supabase db push --remote`로 손으로 올립니다
