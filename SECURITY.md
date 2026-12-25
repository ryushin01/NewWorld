# 보안 정책

## 취약점 제보

공개 이슈나 PR에 취약점 내용을 적지 말고, 저장소의 **Security 탭 → Report a vulnerability**(GitHub 비공개 취약점 신고)로 알려 주세요.

- 포함할 내용: 앱·어드민·Edge Function 중 어디인지, 재현 단계, 예상 영향
- 확인 회신은 영업일 기준 3일 안을 목표로 하고, 고쳐진 버전을 낼 때까지 비공개로 다룹니다
- 지원 버전은 최신 버전입니다(스토어에는 출시하지 않았습니다)

## 비밀값

- 비밀값(`SUPABASE_SERVICE_ROLE_KEY`, `GOOGLE_MAPS_ANDROID_API_KEY`, EAS 환경 변수)은 커밋하지 않고 `.env`·Supabase·EAS 환경 변수에만 둡니다. 이름은 `.env.example`과 `docs/DEVELOPMENT.md`에 있습니다
- `EXPO_PUBLIC_*`은 앱 번들에 들어가므로 비밀값을 넣지 않습니다(`EXPO_PUBLIC_SUPABASE_ANON_KEY`는 공개용 키이며 보호는 RLS가 합니다)
- 웹 데모에는 Supabase 값이나 유료 키를 넣지 않습니다(`scripts/build-web.mjs`가 `.env`를 읽지 않고 지움)

## 데이터 접근

- 모든 테이블과 저장소에 RLS를 적용해 본인 데이터만 접근합니다. 마이그레이션과 시드는 `supabase/tests`(`pnpm run test:db`, PGlite)가 RLS·제약을 검사합니다
- 사진은 비공개 버킷 `record-photos`에 `{user_id}/{record_id}/{파일}` 경로로 둡니다
- Edge Function: `place-search`는 로그인한 사용자만(`Authorization` 토큰 확인), `delete-account`는 로그인한 본인의 계정과 사진만 지우며, `recover-account`는 로그인 전에 부르므로 아이디·복구 코드를 확인하고 서비스 키로만 변경합니다(코드는 확인하는 순간 새 코드로 바뀌어 한 번만 쓰임)
- 입력 길이 상한은 앱(`LIMITS`)과 DB 제약(`20261116000000_input_limits.sql`)이 같은 값이고, 외부 입력은 Zod로 검증합니다

## 기기 저장값

기기 저장값은 `parseStoredJson`·`isRecord`로 읽어 깨진 값을 걸러 냅니다. 데모 모드의 비밀번호는 솔트를 붙인 SHA-256 해시로만 기기에 저장합니다. 웹 데모는 키체인이 없어 저장소(MMKV)를 암호화하지 않고 브라우저 저장소에 둡니다(데모 데이터뿐).

## 오류 수집

Sentry(`EXPO_PUBLIC_SENTRY_DSN`이 있을 때만)에는 아이디·IP(`sendDefaultPii`), 화면 캡처, 뷰 구조, 실패한 요청을 보내지 않고 요청 주소의 쿼리(서명 토큰)를 지웁니다(`docs/DEVELOPMENT.md`).

## 웹 보안 헤더

웹 데모(`/NewWorld/`)와 운영 어드민 데모(`/NewWorld/admin/`)는 GitHub Pages에 있어 응답 헤더를 정할 수 없습니다. 그래서 HTML `<meta>`로 넣을 수 있는 두 가지만 넣습니다(2026-12-19 대표 결정, 호스팅은 옮기지 않음).

- `Content-Security-Policy`: 웹 데모는 `scripts/build-web.mjs`, 어드민은 `apps/admin/index.html`. 스크립트는 같은 출처 번들만 허용하고, 요청은 같은 출처와 웹 데모의 날씨(Open-Meteo), 어드민 운영 모드의 Supabase만 허용합니다. 웹 데모는 고른 사진과 찍은 공유 이미지를 읽으려고 페이지 안의 `blob:`·`data:` 주소도 허용합니다(2.24.5). 웹 데모는 React Native Web이 `<style>`을 만들어 넣어 스타일만 인라인을 허용합니다. 어드민 개발 서버는 React Refresh의 인라인 스크립트 때문에 CSP를 빼고 띄웁니다(`apps/admin/vite.config.mts`). E2E(`e2e/web/offline.spec.ts`, `apps/admin/e2e/admin.spec.ts`)가 meta가 있는지와 CSP 위반이 없는지 봅니다.
- `Referrer-Policy`: `<meta name="referrer" content="strict-origin-when-cross-origin">`

한계(응답 헤더로만 되어 Pages에서는 넣지 못함):

- `X-Content-Type-Options: nosniff`
- `X-Frame-Options`, 그리고 meta CSP가 무시하는 `frame-ancestors`(다른 사이트가 iframe으로 싣는 것을 막지 못함)
- `Permissions-Policy`
- 그 밖에 meta로 안 되는 CSP 기능(`report-uri`·`report-to`, `sandbox`)

이 헤더가 필요해지면 응답 헤더를 정할 수 있는 호스팅으로 옮기는 일을 따로 정합니다.

## 의존성

- 공개된 지 하루가 안 된 패키지는 설치되지 않습니다(pnpm 기본 `minimumReleaseAge`)
- 하위 의존성 취약점은 `pnpm-workspace.yaml` 설정으로 고치고, Dependabot PR은 ryushin01 커밋으로 다시 만들어 병합합니다
- 개인정보 처리는 `docs/privacy-policy.md`에 있습니다
