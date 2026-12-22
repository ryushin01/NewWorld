# Changelog

## 2.24.3 - 2026-12-23

- 수정(접근성): 카드·목록 줄의 접근 이름이 보이는 글자와 어긋나던 것(WCAG 2.5.3 Label in Name, axe `label-content-name-mismatch`)을 고침. 정보가 모두 화면에 보이는 누름 요소(공용 `ListRow` — 장소·여정·코스·연대표 줄, MY 화면 이동 줄, 오늘의 여행지, 여행지 카드, 기록 줄, 여권 도장)는 쉼표로 이어 붙인 레이블을 빼고 보이는 글자가 그대로 접근 이름이 되게 함. 브라우저로 나가는 줄은 보이는 글자 뒤에 "브라우저에서 열기"를 붙이는 레이블을 그대로 둠. 여권 도장의 "○○년 방문" 뜻은 앱 화면 낭독기 힌트로 옮김. 화면 디자인은 그대로
- 테스트: 웹 데모 E2E와 Storybook 스토리 axe에서 `label-content-name-mismatch` 예외를 지워 실제로 검사함(지우자 웹 E2E 6건 실패 → 고친 뒤 통과). 지도 화면 하단 시트의 slider 위반은 `@gorhom/bottom-sheet`가 만든 요소라 그 두 선택자만 이유·날짜와 함께 예외로 두고 AGENTS.md에 "점검 시 고치지도 묻지도 않음"으로 적음. 단위 테스트는 레이블 문자열 대신 보이는 글자로 된 접근 이름을 확인

## 2.24.2 - 2026-12-23

- 수정: 웹 데모 콘솔에 `[expo-notifications] … not yet fully supported on web` 경고가 3건 남던 것을 1건으로 줄임. 도착 알림은 지오펜싱을 쓰는 앱 전용이라 웹에서는 알림 표시 방식(`setNotificationHandler`)과 알림 응답 구독(`useNotificationLink`)을 건너뜀. 남은 푸시 토큰 경고는 라이브러리가 불러오는 순간 스스로 등록하는 모듈(`DevicePushTokenAutoRegistration.fx.js`)이 내어 앱 코드로 막을 수 없음
- 테스트: 웹에서 알림 응답을 구독하지 않는지 보는 단위 테스트, 웹 오프라인 E2E에 expo-notifications 경고가 없는지(푸시 토큰 경고만 예외) 검사를 더함(둘 다 고치기 전에 실패 확인)

## 2.24.1 - 2026-12-23

- 의존성: Dependabot #84의 부·수 버전 묶음 26개 중 25개를 ryushin01 커밋으로 다시 만듦 — `@hookform/resolvers` 7.0.22, `@react-navigation/native` 7.5.4, `@supabase/supabase-js` 2.120.1, `@tanstack/react-query`·`query-async-storage-persister`·`react-query-persist-client` 5.108.8, `html2canvas-pro` 2.6.7, `lucide-react-native` 1.94.0, `react-hook-form` 7.93.0, `@axe-core/playwright` 4.14.1, `@electric-sql/pglite` 0.6.3, `@fontsource/assistant`·`jost` 5.3.1, `@fontsource/noto-sans-kr` 5.3.2, `@lhci/cli` 0.18.0, `@playwright/test` 1.66.1, `@testing-library/react-native` 14.1.1, `@testing-library/user-event` 14.6.15, `@vitejs/plugin-react` 6.3.1, `eslint-config-prettier` 10.2.0, `jsdom` 31.3.0, `lint-staged` 17.7.0, `prettier` 3.10.3, `sharp` 0.35.6, `vite` 8.4.4
- 의존성: `sonner-native`는 0.27.0에 둠. 0.28.0은 웹 빌드에서 스와이프 모듈이 초기화 전에 값을 읽어(`ReferenceError: Cannot access '_' before initialization`) 웹 데모가 첫 화면부터 뜨지 않음(웹 오프라인 E2E 8건 실패로 확인). Dependabot 설정에서 0.28.0을 뺌
- 보안: 간접 의존성 `parse5`를 8.1.1(높음, 잘못된 low surrogate로 서비스 거부, jest-environment-jsdom → jsdom 26, 테스트 전용)로, `plist`를 5.2.2(높음, 바이너리 plist 파서의 끝없는 재귀, Expo config-plugins → xcode → simple-plist, prebuild 전용)로 `overrides`에서 올림. 둘 다 앱 묶음에는 들어가지 않고, Jest 전체와 iOS `expo prebuild`가 그대로 동작함을 확인
- 문서: 시각 회귀 Docker 이미지를 `playwright:v1.66.1-noble`로

## 2.24.0 - 2026-12-22

- 추가: 웹 데모(휴대폰 브라우저)에서도 터치로 당겨서 새로 고침. react-native-web의 `RefreshControl`은 당김을 처리하지 않아 버튼으로만 되던 것을, 새로 고침 버튼이 있는 화면 전부에서 맨 위일 때 아래로 당겼다 놓으면(64px 넘게) 버튼과 같은 조회를 다시 부르게 함. 당기는 동안 위에서 둥근 진행 표시가 내려오고, 진행·결과는 버튼과 같은 `role="status"` 영역이 알림
- 추가: 터치 입력만 당김으로 봄(마우스 휠·트랙패드는 그대로 스크롤). 스크롤이 맨 위가 아니거나 두 손가락·가로 넘김이면 무시하고, 탭·스택에 남아 있는 다른 화면은 반응하지 않음. 브라우저 기본 당김(페이지 다시 읽기)은 `overscroll-behavior-y: contain`으로 끔. 움직임 줄이기 설정이면 표시가 돌거나 미끄러지지 않음
- 테스트: 당김 거리·맨 위 판정 단위 테스트(`src/shared/lib/pull.test.ts`), 웹 E2E에 터치 당김(목록·스크롤 화면·사진 위 버튼 화면·탭 전환 뒤)과 휠·맨 위가 아닐 때 무시, axe

## 2.23.1 - 2026-12-22

- 보안: 웹 데모와 운영 어드민 데모에 `Content-Security-Policy`·`Referrer-Policy`(`strict-origin-when-cross-origin`)를 HTML meta로 넣음. GitHub Pages는 응답 헤더를 정할 수 없어 `X-Content-Type-Options`·`X-Frame-Options`·`Permissions-Policy`는 넣지 못하는 한계로 `SECURITY.md`에 적음. 웹 데모·어드민 E2E가 meta 유무와 CSP 위반을 검사함
- 변경: 어드민 개발 서버는 React Refresh의 인라인 스크립트 때문에 CSP를 빼고 띄움(빌드 결과물에는 그대로)
- 문서: README 크레딧의 회사명(`LIPPS Inc. (립스 주식회사)`)과 출처 문서의 작가명(`Utagawa Kunisada (우타가와 구니사다)`)을 한국어·영어 표기로 바꿈
- 테스트: 시각 회귀 두 파일(웹 데모·어드민)의 Linux 전용 건너뜀 위에 사유 주석을 담

## 2.23.0 - 2026-12-22

- 추가: 데이터를 보여 주는 스크롤 화면 전부에 당겨서 새로 고침. 이미 있던 여행 기록·내 여행지에 더해 실존·환상 탭, 여행지 상세, 장소 상세, 기록 상세, 내 여정, 여정 상세, 여행 여권, 통계, 체크리스트, MY, 장소 검색에 넣음. 맨 위에서 아래로 당기면 그 화면의 조회(TanStack Query `refetch`)를 다시 부르고, 시스템 기본 돌림표(`RefreshControl`)가 불러오는 동안만 보임. 저장 뒤의 자동 재조회에는 돌림표가 내려오지 않음
- 추가: 같은 일을 하는 "새로 고침" 아이콘 버튼(44×44)을 위 화면들의 제목 줄(홈은 제목 옆, 여행지 상세는 가고 싶어요 왼쪽, 검색은 검색 줄 끝)에 둠. 당길 수 없는 키보드·화면 낭독기와 웹 데모에서 씀. 불러오는 동안 `busy`로 알리고 다시 눌리지 않음
- 접근성: 새로 고치는 중·끝남·실패를 iOS·Android는 화면 낭독기 알림(`announceForAccessibility`)으로, 웹은 눈에 보이지 않는 `role="status"`로 알림. 실패하면 남아 있는 화면은 그대로 두고 다른 오류와 같은 토스트로 알림
- 넣지 않은 화면: 앱에 든 카탈로그만 보여 주는 코스·연대표, 기기 대기열을 실시간으로 보여 주는 동기화, 지도(당길 스크롤이 없음), 입력 폼 화면
- 테스트: 훅·버튼·당김 단위 테스트, 내 여정 화면 테스트, 웹 데모 오프라인 E2E(키보드로 버튼을 눌러 status 확인, axe)

## 2.22.1 - 2026-12-14

- 보안: 간접 의존성 `css-what`을 6.2.2에서 8.1.0으로 올림(Dependabot 경고 3건, 선택자 파서). 6.x에는 패치판이 없어 `pnpm-workspace.yaml`의 `overrides`로 고정함. `react-native-svg`의 `css-select`가 쓰는 것으로, 앱은 그 경로(`react-native-svg/css`)를 쓰지 않음

## 2.22.0 - 2026-12-14

- 추가: 어드민 사용자·스탬프 목록의 "CSV 내려받기". 검색 결과 그대로(스탬프는 '더 보기'로 아직 안 보인 것까지) `newworld-users.csv`·`newworld-stamps.csv`로 내려받음. 엑셀이 한글을 읽도록 UTF-8 BOM을 붙이고, `=`·`+`·`-`·`@`로 시작하는 글자 칸은 수식으로 실행되지 않게 작은따옴표를 앞에 둠. 서버 없이 브라우저 안에서 만들어 데모·오프라인에서도 됨. 결과는 `role="status"`로 알림
- 수정: 어드민 주소의 매개변수가 풀 수 없는 % 인코딩이면(`#/users/%E0%A4%A`) `decodeURIComponent`가 `URIError`를 던져 화면이 통째로 죽던 문제. 없는 화면 안내로 보냄(수정 전 실패하는 테스트 추가)
- 성능: 어드민 `dayKey`(대시보드 일별 집계)가 부를 때마다 `Intl.DateTimeFormat`을 새로 만들던 것을 한 번만 만들게 함(5,000번 호출 약 1,000ms → 4~100ms)
- 성능: 어드민 사용자·스탬프 목록이 행마다 전체 배열을 `filter`·`find`하던 조회를 한 번 만든 Map으로 바꿈(회원 500 × 스탬프 5,000 기준 263ms → 0.9ms)
- 정리: 어드민 `useContext` 3곳을 React 19 `use`로 바꿈
- 문서: 로드맵의 현재 버전·마일스톤을 2.22.0에 맞춤

## 2.21.8 - 2026-12-14

- 수정: 어드민이 좁은 휴대폰(390px 이하)에서 모든 화면이 가로로 넘치던 문제(390px에서 17px, WCAG 1.4.10). 바닥글의 큰 `NEWWORLD` 글자가 최소 48px이라 본문 너비보다 넓었고, 넘친 만큼 고정된 위쪽 막대도 늘어나 `Menu` 단추가 잘려 보였음. 767px 이하에서 글자 크기를 화면 너비에 맞춤(`min(48px, 10vw)`). 390·320px에서 가로 넘침이 없는지 보는 E2E 추가
- 수정: 웹 데모에서 현장 인증·기록 저장 직후 화면을 새로 열면 방금 저장한 것이 여권 등에 30초쯤 안 보이던 문제(예: 네 곳을 인증하고 곧바로 여권을 열면 3곳). 저장은 됐지만, 기기에 남겨 두는 조회 캐시(1초에 한 번만 씀)가 저장 전 값으로 되살아나 `staleTime` 동안 다시 받지 않았음. 캐시를 되살린 직후 서버 데이터 목록을 다시 받게 함(끊겨 있으면 기기의 마지막 값과 대기 중인 변경을 그대로 씀). 앱을 껐다 바로 켤 때도 같음. 웹 E2E 추가
- 수정: 안내 문구의 조사를 받침에 따라 고름(`여정을(를) 저장했습니다.` → `여정을 저장했습니다.`, `태그은(는)` → `태그는`). 앱 7곳과 어드민 4곳. 한글로 끝나지 않는 이름은 지금처럼 `을(를)`로 둘 다 적음
- 추가: README의 웹 데모 9장·어드민 10장을 다시 찍는 `pnpm run screenshots:web`(`scripts/screenshots-web.mjs`). 빌드를 빈 포트에 띄워 헤드리스 Chromium으로 찍고 날짜를 고정함. 이 스크립트로 19장을 다시 찍음
- 제거: README에서 쓰지 않던 `docs/images/admin-mobile-dashboard.jpg`

## 2.21.7 - 2026-12-14

- 수정: iOS·Android 앱에서 여행 여권 화면이 `TypeError: undefined is not a function` 오류 화면으로 열리던 문제. 앱의 Hermes 엔진에 없는 `toSorted`(ES2023)를 2.21.6에서 썼기 때문으로, 복사한 배열을 `sort`로 정렬하게 바꿈(뱃지 계산, 세계 화면 가까운 순 정렬, 데모 체크리스트). 웹·Jest에서는 재현되지 않아 앱 코드의 `toSorted`를 ESLint 규칙으로 막음
- 수정: 가운데 놓인 짧은 버튼("다시 시도" 등)의 글자가 테두리에 붙던 문제. 공용 `Button`에 좌우 여백 24를 둠

## 2.21.6 - 2026-12-08

- 문서: 앱·운영 어드민·Edge Function의 소스 주석을 처음 읽는 사람도 흐름을 따라갈 수 있게 다시 씀. 로직·화면 코드는 의미 있는 줄마다(분기, 오류 처리, 저장 순서, 접근성 속성, 훅과 쿼리) 한국어 주석을 달고, 단순 import·대입처럼 뻔한 줄은 비움. 데이터·생성 파일(카탈로그, 사진 목록, 데모 데이터)은 파일 맨 위 설명만 둠. 사실과 다른 주석은 바로잡음(관리자 표 `public.admins` → `private.admins`, 홈 시트 체크리스트 요약 문구 등)
- 변경: React 19 방식으로 `forwardRef`를 걷어 내고 `ref`를 일반 prop으로 받음(`AppMapView`, `Field`, 웹 `Touchable`·`AppText`, 웹 지도 대역)
- 변경: 화면마다 따로 있던 코드를 공통화. 조회 오류 표시 `QueryErrorView`, 상세 화면 아이콘 버튼 `ActionButton`과 작은 지도 `MiniMap`, 체크리스트 목록 이름 길이 상수, 카탈로그 장소 만들기 `toCatalogPlace`, 데모 백엔드의 `myId`·`verifyPassword`
- 변경: `as` 단언을 타입 가드(`isRecord`)와 변수로 바꿈(오류 판별, 저장값 읽기, Edge Function 오류 문구, 프로필 사진 경로). 앱의 장소 검색·주소 찾기 응답은 Zod로 검사한 뒤 씀
- 변경: 알림을 눌러 여는 여행지 주소를 `useEffectEvent`로 처리하고, 여정 하나는 TanStack Query `select`로 고름. 검색 화면은 기기 안 검색에 `useDeferredValue`, 정렬은 `toSorted`
- 변경: 어드민 ID 형식 검사(`slugSchema`)를 `shared/api`로 옮겨 코스 폼이 여행지 폼(같은 feature 계층)을 가져오지 않게 함. 대화상자 닫힘은 `onClose` prop으로 받음

## 2.21.5 - 2026-12-07

- 수정: 앱 여행 여권 화면 아래쪽 "실존 유적"·"환상 세계" 도장 그리드가 웹에서 창 너비로 칸 크기를 계산해 레이아웃이 깨지던 것을, 기념 뱃지와 같은 3열 비율 칸(도장 지름 96)으로 고침
- 추가: 어드민 화면 사이를 오갈 때 "불러오는 중입니다…" 로딩 표시(`PageLoading`). 화면을 `React.lazy`로 나눠 옮길 때 코드를 받는 동안 보이고, `role="status"`로 알리며 동작 줄이기에서는 선이 멈춤

## 2.21.4 - 2026-12-06

- 변경: 모바일 앱의 영문 원어명 글꼴을 Sorts Mill Goudy에서 Della Respira(`@expo-google-fonts/della-respira`, 400)로 바꿈. 한글 글꼴은 그대로
- 변경: 운영 어드민의 영문·숫자 글꼴을 Open Sans에서 Assistant(`@fontsource/assistant`, 600·700·800)로 바꿈. 한글(Noto Sans KR)과 로고·큰 영문 글자(Jost)는 그대로
- 제거: 쓰지 않는 `@expo-google-fonts/sorts-mill-goudy`·`@fontsource/open-sans` 의존성
- 보류: 어드민 한글 글꼴 한림고딕체는 눈누 라이선스 요약에 '복제·배포 금지'가 있어 적용하지 않음

## 2.21.3 - 2026-12-06

- 보안: 오버라이드로 minimatch 11.0.10(공유 패턴 캐시의 프로토타입 키 우회, 2026-12-05 경고)으로 올림(개발 도구 경로)

## 2.21.2 - 미출시

- 도구: Stylelint(`stylelint-config-standard`, `stylelint.config.mjs`)와 `pnpm run lint:css`(어드민 CSS 5개 파일, `pnpm run check verify`에 포함). 커밋 전 lint-staged가 CSS에 `stylelint --fix`와 Prettier를 돌림. 기존 위반은 자동 수정했고(빈 줄·알파 표기 `0.4` → `40%`·`currentColor` → `currentcolor`·`max-width` → `width <=` 범위 표기), 클래스 이름 규칙은 기존 BEM 관례에 맞추고, `:not(a):not(b)` 자동 변환(특이도 변화)·`@import` 표기 변경은 쓰지 않으며, 순서를 옮겨야 하는 `no-descending-specificity`는 어드민 CSS에서 끔
- 변경: 어드민 CSS의 `.visually-hidden`에서 폐기 예정 속성 `clip: rect(0 0 0 0)`을 `clip-path: inset(50%)`로, 둘로 나뉜 `.tile` 규칙을 하나로 합침(화면은 그대로)
- 문서: `SECURITY.md`, `ROADMAP.md`, `DEPLOYMENT.md`, `docs/ARCHITECTURE.md`, `docs/API.md`, `docs/INTEGRATION.md`, `docs/DESIGN_SYSTEM.md`, `docs/RUNBOOK.md`, `docs/adr/001-expo-fsd-supabase-demo-mode.md`, `.github/PULL_REQUEST_TEMPLATE.md`. README CI 배지에 `?branch=main`. husky·lint-staged와 어드민 jsx-a11y는 이미 있어 그대로

## 2.21.1 - 미출시

- 의존성: Dependabot #56과 같은 12개를 ryushin01 커밋으로 올림. @hookform/resolvers 7.0.9, @supabase/supabase-js 2.119.2, @tanstack/react-query·query-async-storage-persister·react-query-persist-client 5.108.4, lucide-react-native 1.79.0, @electric-sql/pglite 0.6.0, @storybook/addon-a11y·react-native-web-vite 10.6.8, @storybook/react-native 10.7.3, storybook 10.6.8, lint-staged 17.6.2. `pnpm audit` 알려진 취약점 0건
- 번들 예산: 위 업데이트로 웹 데모 JS가 약 0.9 kB 늘어 예산을 넘어, 사용자 결정으로 첫 화면 1790 → 1800 kB, 전체 1940 → 1950 kB로 올림(`scripts/size-limit-web/.size-limit.json`)

## 2.21.0 - 미출시

- 기념 뱃지 36종: 15종 추가(스탬프 40개 '끝없는 여정', 대륙별 아시아·유럽·아프리카·아메리카, 문화권별 그리스·로마·동양·북유럽·켈트·중동·이집트·신대륙, 모든 코스 완주 '모든 길의 끝', 실존 유적 전부 '역사의 증인', 환상 세계 전부 '전설의 주인', 모든 여행지 '신세계'). ryushin0(마스터) 계정은 36종을 모두 받은 상태(획득일은 조건을 채운 인증 날짜). 어드민 목데이터와 Supabase 시드(`supabase/seed/admin-demo.sql`)도 36종
- 희귀도: 일반·고급·희귀·영웅·전설·신화 6등급. 위로 갈수록 적게(12·9·7·4·3·1개, 신화는 '신세계' 하나). 메달 테두리·아이콘과 바탕을 등급 색으로 칠하고, 색은 참고색(흰·초록·파랑·보라·주황·진홍)을 앱의 사암·보라 톤에 맞게 누른 테마 토큰(`badgeCommon`…`badgeMythicSoft`, 밝은·어두운 화면 모두 대비 4.5:1 이상). 등급 이름을 메달 아래 글자와 스크린 리더 레이블로도 알림
- 여행 여권: 기념 뱃지 목록을 3단 그리드로 화면 가운데에 정렬(웹 데모처럼 화면이 창보다 좁아도 가운데)

## 2.20.2 - 미출시

- 보안: 개발 도구(Jest·Metro·Expo CLI)가 끌어오던 하위 의존성을 `pnpm-workspace.yaml`의 `overrides`로 고쳐진 버전으로 올림(2026-12-05). cross-spawn 7.0.6 → 7.1.2(GHSA-ghv9-86vm-4v8m·GHSA-m6qr-m48x-3xhh), ws 7.5.13 → 7.5.14·8.22.1 → 8.23.0(GHSA-37g9-w4hg-h9qr), glob 10.5.0·13.0.6 → 14.0.6(GHSA-3g3m-2fjr-6pw4·GHSA-qxr8-q827-836c), minimatch 9.0.9·10.2.6 → 11.0.9(GHSA-g3hv-75wg-m249·GHSA-c859-jr93-m5j4), terser 5.51.2 → 5.51.4(GHSA-6jpm-p5cq-9q44), node-forge 1.4.3 → 1.4.4(GHSA-w73w-hhm4-q25p). `pnpm audit` 알려진 취약점 0건. 앱 동작은 그대로

## 2.20.1 - 미출시

- 검사 한 번에: `pnpm run check [verify|web|admin|storybook]`(`scripts/check.mjs`)이 CI와 같은 검사를 돌리고 단계별 시간을 표로 보여 줌. CI의 네 작업(verify·web-offline·admin-web·새 storybook)이 이 명령을 부름
- 커버리지: Jest(앱)·Vitest(어드민) 커버리지와 기준 검사(`scripts/coverage-check.mjs`). 로직 계층(shared/lib, */model, */api, Edge Function 순수 로직)은 80% 이상(앱 줄 92.4·분기 80.5%, 어드민 줄 95.4·분기 82.3%), 전체는 지금 값(앱 줄 58.4%, 어드민 66.0%)을 기준선으로. 표를 CI 작업 요약에 씀. 쿼리 훅(장소·기록·여정·인증·체크리스트·세션·장소 검색)·내보내기·위치·어드민 데모 백엔드 테스트 추가
- 시각 회귀: Playwright `toHaveScreenshot`으로 웹 데모(휴대폰·데스크톱)·어드민(데스크톱·모바일) 주요 화면과 Storybook 모든 스토리를 비교(Linux CI 기준 이미지, 시각 고정)
- Storybook(웹): react-native-web + Vite 웹 Storybook(`.storybook/`, `pnpm run storybook`)과 addon-a11y(`test: 'error'`). 모든 스토리를 axe로 검사해 위반이면 실패. 조회 훅을 쓰는 스토리(뱃지 카드·축하 화면·동기화 띠)에 QueryClient를 줌(휴대폰 Storybook도)
- 접근성: 장식 사진(카드·스탬프·여권·엽서·기록 행·프로필·갤러리)이 웹에서 `alt` 없이 나오던 것을 고침(expo-image 웹은 `alt`가 아니라 `accessibilityLabel`을 `<img alt>`로 씀). 웹 데모 E2E의 사진 제외 목록을 지움. 로딩 버튼의 돌림표를 낭독에서 뺌(버튼 이름과 busy 상태가 알림)
- 성능: 웹 데모 번들 예산 추가(첫 화면 JS 1790·전체 JS 1940 kB gzip, 지금 측정값). 어드민 예산(JS 175·CSS 70 kB)과 Lighthouse 기준은 그대로. Edge Function `place-search` 로컬 부하 측정(`pnpm run bench:place-search`, 외부 요청 없음)
- CI 시간 줄이기: Playwright 브라우저·Expo Metro(`EXPO_METRO_CACHE_OUTPUT_DIR`)·Vite·Storybook·Jest 변환 캐시, 같은 PR의 이전 실행 취소(`concurrency`), 문서만 바뀌면 서식만 검사, 빌드 하나를 E2E·시각 회귀·번들 예산·Lighthouse가 함께 씀. 실패할 때만 리포트·차이 이미지를 7일 보관
- 의존성(개발용): @storybook/react-native-web-vite, @storybook/addon-a11y, @vitest/coverage-v8

## 2.20.0 - 미출시

- 운영 어드민 목데이터를 DB 스키마와 같은 모양으로: 회원(`admin_users`: 닉네임·사진 경로·가입일, 본명 없음), 로그인 계정(`auth.users` 아이디 주소), 관리자(`private.admins`의 데모 관리자), 프로필 사진 파일(`avatars` 버킷 대역), 스탬프의 인증 위치(위도·경도)와 기록 시각, 신고의 처리 관리자(`handled_by`), 수록 표의 수정 관리자(`updated_by`)를 채움. 회원·스탬프·신고 ID를 실제처럼 UUID로 바꾸고(5eed로 시작), 닉네임 초기화 규칙도 DB 함수와 같게 맞춤. 저장 키를 `newworld-admin.demo.v2`로 올려 예전 데모 데이터는 새 시드로 바뀜
- 한 원천: 뱃지 이름·설명·색·조건을 `src/entities/destination/model/badge-catalog.ts`로 옮겨 앱 뱃지 계산과 어드민 시드가 함께 씀(어드민에 따로 적어 두던 뱃지 목록을 지움)
- Supabase 시드: 같은 목데이터에서 `supabase/seed/admin-demo.sql`을 만드는 `pnpm run db:seed:export`(`--check`로 어긋남 검사, `--avatars`로 버킷에 올릴 JPEG 사진). 시각은 기준 시각과의 차이로 넣고, 여러 번 실행해도 늘지 않음. 실제 개인정보·비밀번호는 없음
- 검증: PGlite에 마이그레이션 + 시드를 넣어 표·칸이 목데이터와 같은지, 데모 관리자가 어드민 RLS로 회원·스탬프·신고를 보고 신고를 처리하는지, 일반 회원은 자기 것만 보는지 검사(`supabase/tests/seed.test.mjs`, `test:db`). 목데이터의 DB 제약(길이·형식·세계와 분류)과 관계(회원↔스탬프↔여행지, 신고자·대상·처리자, 가입 뒤 인증·인증 반경)를 보는 Vitest
- ryushin0(마스터) 데모 계정: 여행지 55곳을 모두 다녀와 기록하고 현장 인증 스탬프 55개, 기념 뱃지 21개, 전설의 현장 코스 9개 완주, 여행 여권을 채운 계정. 방문은 2024년 12월부터 2026년 11월까지 지역별 여행으로 고르게 퍼뜨림(`src/shared/api/demo-master.ts`, `pnpm run demo:master`). 프로필 사진은 앱 번들(`assets/demo/ryushin0.webp`)에 넣어 오프라인에서도 보임. 앱 로그인 화면에 'ryushin0(마스터)로 둘러보기'(비밀번호 없음), 어드민 회원 목록·상세와 Supabase 시드에도 같은 계정
- 어드민 대시보드: 스탬프를 많이 모은 회원 5명(사진·가입일·스탬프 수, 회원 상세로 이동)
- 문서: `docs/supabase-restore.md`(Supabase를 다시 켤 때: 복원 → `db push --remote` → 시드 → 함수 배포 → 관리자 등록 → 데모 모드 끄기, 무료 플랜 활성 프로젝트 2개 한도와 Pro 결제), README 데모 안내와 화면(첫 화면, 마스터 여권, 어드민 지표·회원 순위·마스터 상세)
- 의존성: `expo-asset`(SDK 58에 들어 있던 것을 앱 번들 사진 주소에 직접 쓰려고 명시)
- 테스트: 웹 데모 E2E에 마스터 둘러보기(55곳·뱃지 21/21·사진), 어드민 E2E에 대시보드 순위·회원 상세

## 2.19.1 - 미출시

- 오프라인 검증 확대: 웹 데모 오프라인 E2E가 탭만이 아니라 모든 경로(여행지 상세, 코스, 연대표, 여권, 내 여행지·장소, 지도에서 설정, 기록·여정 상세·수정·추가, 검색, 통계, 체크리스트, 동기화, 프로필·계정 화면)를 주소로 바로 열어 데모 데이터·axe·외부 요청을 봄. 날씨(Open-Meteo) 실패 안내, 기기 안 장소 검색, 데모 현장 인증 → 여권 스탬프, 코스로 여정 만들기, 엽서 미리보기 상태도 외부 요청을 막은 채 검사
- 어드민 오프라인 E2E: 여행지 상세·수정, 코스 추가·수정, 사용자 상세, 없는 화면까지 주소로 바로 열어 제목·axe·외부 요청을 검사(데스크톱·모바일)
- 수정: 웹 데모 로컬 서버를 GitHub Pages처럼 없는 경로에 `404.html`(같은 앱)을 주는 `scripts/serve-web.mjs`(`pnpm run serve:web`)로 바꿈. `expo serve`는 하위 경로를 바로 열거나 새로고침하면 Not Found였음. 포트는 `WEB_E2E_PORT`로 바꿀 수 있음
- 접근성: 로딩 돌림표(웹의 `role="progressbar"`)에 이름이 없어 axe `aria-progressbar-name` 위반이던 것을 고침(이름을 감싼 칸이 아니라 돌림표에 붙임)
- 확인: `.env` 없이 웹 데모·어드민·iOS·Android 번들이 데모 모드로 만들어지고, 운영 웹 데모·어드민(Supabase 일시 중지 상태)이 github.io 밖 요청 없이 데모 데이터로 뜨는 것을 확인

## 2.19.0 - 미출시

- 운영 어드민: 앱의 운영 데이터를 관리하는 웹 어드민을 새로 만듦(`apps/admin`, Vite 8 + React 19, FSD, 해시 주소 라우팅). 여행지(신화·전설·역사·사실) 목록·검색·필터·추가·수정·숨김, 전설의 현장 코스(들르는 여행지 순서 편집), 현장 인증 스탬프 목록·취소, 기념 뱃지 이름·설명·숨김, 사용자 목록·상세, 닉네임·프로필 사진 신고 처리(닉네임 초기화·사진 내리기·기각), 대시보드(회원·최근 가입·스탬프·대기 신고 지표, 30일 가입·스탬프 막대 그래프와 표, 인기 여행지 10곳). 폼은 React Hook Form + Zod, 데이터는 TanStack Query
- 공개 데모: https://ryushin01.github.io/NewWorld/admin/ (GitHub Pages, 웹 데모와 같은 배포에 `admin/` 하위 경로로 올림). `VITE_DEMO=1`로 빌드해 앱 카탈로그(여행지 55곳·코스 9개)와 회원 26명·스탬프·신고 시드 데이터를 브라우저 저장소에 두고 돎. '관리자로 둘러보기' 입장 버튼, 데모 안내 띠, '데모 데이터 초기화'. 서버·외부 글꼴 요청이 없어 인터넷이 끊겨도 내용과 함께 뜸. 데모 모드가 꺼지면(`VITE_SUPABASE_URL`·`VITE_SUPABASE_ANON_KEY`) 실제 Supabase로 동작
- 디자인: lipps.co.jp를 레퍼런스로(사용 허락) 붉은 테두리, 왼쪽 세로 흐르는 글자 띠와 붉은 로고 칸, 칸으로 나뉜 머리, 흰 글자가 흐르는 큰 영문 제목 띠, 뉴스 목록 모양의 행(흰 막 밀림·썸네일 확대·붉은 제목), `[ VIEW → ]` 버튼, 전체 화면 메뉴, 로딩 숫자, 회전하는 SCROLL DOWN, easeOutQuint(`cubic-bezier(0.23, 1, 0.32, 1)`) 모션을 옮김. 글꼴은 Open Sans·Noto Sans KR·Jost(무료, 번들에 넣음), 사진 대신 직접 그린 타일·프로필 그림. 대비가 모자란 회색 머리글(#c2c2c2 → #6f6b6a)과 작은 붉은 글자(#e61517 → #cc1114), 입력칸 테두리(#8a8584)만 같은 계열에서 보정
- 서버: 마이그레이션 `20261127000000_admin.sql`. 관리자 표 `private.admins`와 `public.is_admin()`, 수록 여행지·코스·뱃지 표(`catalog_destinations`·`catalog_courses`·`catalog_badges`, 회원은 숨기지 않은 항목만 읽고 쓰기는 관리자만), 프로필 `created_at`, 본명을 뺀 관리자용 회원 보기 `admin_users`, 스탬프 관리자 읽기·취소 정책, 신고된 프로필 사진 관리자 읽기, 신고 표 `profile_reports`(회원은 남을 신고하고 자기 신고만 봄)와 처리 함수 `admin_handle_report`. 운영 서버(일시 중지)에는 아직 적용하지 않음
- 접근성: 본문 바로가기, 화면마다 고유한 `<title>`, 화면이 바뀌면 제목으로 초점 이동, 입력 오류를 `aria-invalid`·`aria-describedby`로 잇고 첫 오류 칸으로 초점 이동, 모달은 초점 가두기·Escape·연 버튼으로 초점 복귀, 결과 안내 `role="status"`, 장식 글자는 낭독에서 뺌, 움직임 줄이기 설정 존중. 어드민에만 eslint-plugin-jsx-a11y 권장 규칙
- 테스트: Vitest + Testing Library 단위·컴포넌트 20개(데모 백엔드, 통계, 폼 검사, 입장 → 대시보드, 검색·필터, 여행지 추가 오류·저장, 신고 처리, 메뉴 모달; axe 포함), Playwright E2E(`pnpm run test:admin:e2e`, 데스크톱·모바일, 외부 요청 차단·오프라인 이동·모든 화면 axe, 데모 입장 → 여행지 추가·수정·숨김 → 신고 처리, 초기화), RLS 6개(`pnpm run test:db`), 번들 예산(size-limit, 첫 화면 JS 175kB·CSS 70kB gzip), Lighthouse CI(성능 0.9·접근성 1·권장 사항 0.95, 결과는 파일로만). CI에 `admin-web` 작업 추가
- 의존성(개발용): vite, @vitejs/plugin-react, vitest, jsdom, @testing-library/react·dom·user-event·jest-dom, axe-core, size-limit, @size-limit/file, @lhci/cli, eslint-plugin-jsx-a11y, @fontsource/open-sans·noto-sans-kr·jost, @types/react-dom. 앱 번들과 모바일 앱은 그대로

## 2.18.1 - 미출시

- 변경: 앱 코드의 HTTP 호출을 Fetch API 직접 호출에서 redaxios 0.5.1로 바꿈. Open-Meteo 날씨 조회(`src/shared/api/conditions.ts`), 웹 데모의 찍은 이미지 공유(`use-capture-share.ts`, `responseType: 'blob'`)와 사진 읽기(`photo.web.ts`, `'blob'`·`'arrayBuffer'`), Edge Function `place-search`의 Photon 호출(`npm:redaxios@0.5.1`)
- 동작 유지: redaxios 0.5는 `signal`을 fetch에 넘기지 않아 `fetch` 옵션으로 감싸 날씨 10초·Photon 8초 시간 제한을 그대로 둠. 실패 상태는 예전처럼 날씨는 `null`, Photon은 상태 코드가 담긴 오류(502)로 처리하고, JSON이 아닌 응답은 예전 `response.json()`처럼 실패로 처리함. TanStack Query·데모 모드는 그대로
- 테스트: 날씨 조회의 주소(예보·기록 보관), 실패 상태, JSON이 아닌 응답, 시간 제한과 웹 데모의 이미지 공유·사진 읽기 테스트를 더함

## 2.18.0 - 미출시

- 웹 데모 SEO 기초: 한국어 `<title>`·설명, `canonical`(`https://ryushin01.github.io/NewWorld/`), Open Graph·Twitter 카드, 홈 JSON-LD `SoftwareApplication`, JavaScript를 끈 경우의 `<noscript>` 안내를 웹 빌드 후처리(`scripts/build-web.mjs`)에서 `index.html`에 넣음. 모바일 앱과 화면은 그대로
- 웹 데모 산출물: 빌드가 `sitemap.xml`(200으로 열리는 첫 화면만; 다른 경로는 404.html이 받아 404 상태라 뺌)과 공유용 `og-image.png`(1200×630, 앱 아이콘에서 sharp로 생성, 외부 요청 없음)를 `dist/`에 만들어 Pages에 함께 올림. 하위 경로 사이트라 루트 `robots.txt`는 두지 않음
- 테스트: 홈 HTML의 meta·canonical·JSON-LD, `sitemap.xml` 절대 주소, `og-image.png` 크기를 보는 Playwright 검사(`e2e/web/seo.spec.ts`, `pnpm run test:web`에 포함)

## 2.17.3 - 미출시

- 오프라인 검증: 웹 데모를 빌드해 localhost 밖 요청을 모두 막은 상태에서 둘러보기 → 실존·환상·지도·기록·MY 탭이 데모 데이터와 함께 뜨는지, axe(WCAG 2.2 AA) 위반과 외부 요청이 없는지 보는 Playwright E2E(`pnpm run test:web`, `e2e/web/offline.spec.ts`)와 CI `web-offline` 작업. 조사해 보니 데모 모드는 이미 서버·CDN 없이 돌아 앱 동작은 바꾸지 않음
- 웹 접근성: 웹에서 제목(`role="heading"`)에 `aria-level`이 없어 axe가 막던 것을 고침(기본 2단계)
- 문서: 개발 문서의 오프라인 동작에 데모 모드가 인터넷 없이 도는 범위와 `test:web`, README 웹 데모 절과 버전 배지

## 2.17.2 - 미출시

- 의존성: Sentry React Native 8.28.0 → 8.28.1(Expo SDK 58 범위 `~8.28.0` 안). Sentry가 2026-11-13 iOS 서명 인증서를 폐기해 이전 판은 iOS 빌드에서 `Sentry.xcframework` 서명 검증이 `CSSMERR_TP_CERT_REVOKED`로 실패할 수 있음. 같은 내용을 새 인증서로 다시 낸 판(iOS SDK 9.29.0 → 9.29.3)으로 올림
- 의존성: Expo SDK 58 패치판으로 맞춤(`npx expo install --fix`, 17개). expo 58.0.26, expo-router 58.0.32, expo-location 58.0.22, expo-notifications 58.1.9, expo-dev-client 58.0.21 등과 jest-expo 58.0.15. expo-image-manipulator는 58.0.16 그대로라 우선순위 패치(`patches/`)도 그대로 적용됨
- 의존성: @hookform/resolvers 7.0.7, lucide-react-native 1.74(Dependabot #41). 앱이 쓰는 아이콘 43개는 1.72·1.73·1.74에서 도형이 같음

## 2.17.1 - 미출시

- 표기: '아서왕'을 '아더왕'으로 바꿈. 아발론·카멜롯·스톤헨지 소개와 '켈트·아더왕' 묶음, 코스 '아더왕의 길'과 완주 뱃지 이름, 《아더왕의 죽음》 같은 읽을거리, 데모 데이터에 적용. 번존스의 그림 제목도 〈아발론에서 잠든 아더〉로, 크노소스 소개의 고고학자 아서 에번스(Arthur Evans)도 아더 에번스로 맞춰 인물 이름 '아서'를 모두 '아더'로 씀
- 이미 저장한 데이터는 바꾸지 않음: 이전 판에서 코스로 만든 체크리스트 이름('아서왕의 길')과 여행지를 내 장소로 담을 때 붙은 태그('켈트·아서왕')는 사용자가 고칠 수 있는 내용이라 그대로 남음
- 의존성: JS 라이브러리 10개를 패치·마이너 판으로 올림(tamagui·@tamagui/* 3.3.3, react-hook-form 7.92, @hookform/resolvers 7.0.6, @react-navigation/native 7.5.2, lucide-react-native 1.73, prettier, lint-staged). Dependabot #37에서 Expo SDK가 버전을 정하는 `@sentry/react-native`(8.35)만 뺌. iOS 번들을 이전 판과 모듈별로 비교해 바뀐 것은 라이브러리 코드뿐이고 앱 모듈(Tamagui 컴파일러가 바꾼 화면 코드 포함)은 그대로임을, 웹 데모 화면 5개가 이전 판과 픽셀까지 같음을 확인
- Dependabot이 Expo SDK가 정하는 `@sentry/react-native`·`jest-expo`·`eslint-config-expo`도 올리지 않게 함(이 패키지는 `npx expo install --fix`로만 올림)

## 2.17.0 - 미출시

- 웹 데모: https://ryushin01.github.io/NewWorld/ (GitHub Pages). `main`에 앱 코드가 바뀌면 `deploy-web.yml`이 `pnpm run build:web`으로 만들어 올림. `.env`를 읽지 않고 Supabase 값을 지워 늘 데모 모드(가상 데이터, 브라우저 저장)로 빌드되고 비밀 값이 필요 없음. 새로고침·하위 경로는 `404.html`(같은 앱)이 받고, 넓은 화면에서는 휴대폰 폭으로 가운데에 둠
- 웹 화면이 깨지던 원인: Tamagui 컴파일러가 웹에서 정적 스타일을 클래스 이름으로 바꾸지만 그 CSS가 Expo 웹 번들에 실리지 않아 가로 배치·여백·색이 빠졌음(개발 문서에 '보류'로 남아 있던 문제). 웹 번들만 Expo 기본 변환기로 넘겨 Tamagui가 실행 중에 스타일을 넣음(`metro.transformer.js`). iOS 번들은 이전 설정과 바이트 단위로 같음
- 웹 접근성: Tamagui 3가 웹에서 `accessibility*` 속성을 바꾸지 않아 버튼이 버튼으로 읽히지 않고 Tab으로 갈 수 없었음. 웹에서만 `Touchable`·`AppText`·`Field`의 역할·이름·상태·오류를 `role`·`aria-*`로 바꾸고, Tab 초점과 Enter·Space 누르기, `:focus-visible` 초점 표시를 더함. 장식용 스위치·프로필 사진은 웹에서도 낭독·Tab 순서에서 뺌. `<html lang="ko">`
- 웹 대체: `react-native-maps`는 웹을 지원하지 않아 지도 자리에 안내를 둠(웹 번들에서만 대체 모듈). `Alert.alert`는 react-native-web에서 아무것도 하지 않아 확인 창이 뜨지 않고 삭제·로그아웃·나가기가 멈췄으므로 브라우저 `alert`·`confirm`으로. 사진은 브라우저 저장소에 data URL로(한도를 넘으면 메모리), 여권·뱃지·엽서 공유와 CSV·JSON 내보내기는 브라우저 공유 창이나 내려받기로. 도착 알림은 권한을 묻기 전에 앱에서만 된다고 알림. NetInfo의 인터넷 확인 요청(`/`)이 Pages에서 404가 나 웹에서는 끔
- 의존성: `react-dom`, `react-native-web`(Expo SDK 58 권장판), `html2canvas-pro`(react-native-view-shot이 웹에서 화면을 이미지로 찍을 때 쓰는 선택 의존성)

## 2.16.0 - 미출시

- 운영: 오류 모니터링(Sentry React Native 8.28, Expo SDK 58 권장판). `EXPO_PUBLIC_SENTRY_DSN`이 있을 때만 켜지고, 화면 오류(루트 ErrorBoundary)와 처리하지 않은 오류를 보냄. 아이디·IP, 화면 캡처, 뷰 구조, 실패한 요청은 보내지 않고 콘솔 기록을 버리며 요청 주소의 쿼리(서명 토큰)를 지움. 성능 추적은 끔
- 소스 맵은 아직 올리지 않음(올리는 방법은 개발 문서). 업로드용 `@sentry/cli` 설치 스크립트는 `allowBuilds`에서 막아 둠(pnpm 12 CI 설치 실패 방지)
- 개인정보 처리방침에 Sentry 전송·위탁 줄, `.env.example`과 개발 문서에 DSN
- 버그: 기기가 바쁠 때 사진 저장이 몇 분씩 끝나지 않던 문제. expo-image-manipulator가 iOS에서 사진 줄이기를 가장 낮은 우선순위(`.background`)로 돌려, 부하가 높은 시뮬레이터에서 HEIC 사진 한 장에 7분이 걸렸음. 사용자가 기다리는 작업의 우선순위(`.userInitiated`)로 바꾸는 패치를 넣음(`patches/`, 같은 사진 29초 → 0.35초). SDK 58은 Expo 모듈을 미리 컴파일해 링크하므로 이 모듈만 소스로 빌드(`expo.autolinking.ios.buildFromSource`)
- 용량: 줄인 사진을 올리거나 보관한 뒤 캐시 폴더(`ImageManipulator`)에 남던 임시 JPEG를 바로 지움. 저장한 사진 수만큼 앱 용량이 늘어나던 문제
- 버그: 기록에 같은 사진을 다시 고르면 두 번 붙던 문제. 선택기가 고를 때마다 사진을 새 파일로 복사해 주소로는 같은 사진을 알아보지 못했음(iOS). 보관함 ID(`assetId`)가 있으면 그것으로 비교. 사진 선택 칸에 테스트와 스토리 추가
- 메모리: 데모 모드도 서버 모드처럼 사진을 한 장씩 줄임(여러 장을 한꺼번에 풀지 않음). 중간 사진이 실패하면 앞에서 저장한 파일을 지워 기록 없이 남는 파일이 없음
- 로컬 Release 빌드(E2E, README 화면 촬영) 전에 `expo prebuild --no-clean`으로 app.config의 아이콘·스플래시·권한을 네이티브 폴더에 반영. 출시 체크리스트(`docs/release-checklist.md`)와 백업·복원 절차(개발 가이드: 데이터 덤프와 사진 버킷, 그때의 마지막 마이그레이션을 받아 두고, 새 프로젝트에 그 마이그레이션까지 올린 뒤 데이터를 넣고 남은 마이그레이션·설정·함수·사진 순서로 되돌림)
- 문서: Supabase CLI 3부터 `db push`·`db dump`가 `--remote` 없이는 로컬 DB를 대상으로 해, 서버 준비·적용 안내가 원격에 적용되지 않던 것을 바로잡음(`--remote`)

## 2.15.0 - 미출시

- 기능: 여행지 초성 검색. 실존·환상 탭, 검색 화면, 여정 만들기에서 이름과 지역을 초성(`ㅍㄹㅁㄷ` → 기자 피라미드)이나 치는 중인 마지막 글자(`아발로` → 아발론)로도 찾음. 검색 화면의 내 장소 이름도 같음. 긴 소개 문장에는 초성을 맞추지 않음(엉뚱한 결과 방지)
- 기능: 사진 크게 보기에서 확대한 채로 끌어 다른 부분을 봄. 끌 수 있는 범위는 화면에 맞춘 사진 크기로 세어(세로 화면의 정사각형 사진도 빈 곳이 보이지 않음) 줄이는 동안에도 범위 안으로 당김. 확대한 동안에는 옆 사진으로 넘어가지 않고, 확대를 풀면 넘김. 크게 보기에도 목록과 같은 쪽 번호("1 / 3")를 두고, 직접 넘기면 iOS에서도 화면 낭독기가 읽음(목록 쪽 번호도 같음)
- E2E: 사진 흐름에서 크게 보기의 쪽 번호와 옆으로 넘기기를 확인

## 2.14.0 - 미출시

- 안정성: 화면을 그리다 예외가 나면 Release 앱이 빈 화면으로 멈추던 것을 안내와 다시 시도로(루트 ErrorBoundary). 시작 중에 나면 남은 스플래시를 내림
- 성능: 장소·기록을 저장하거나 밀린 변경을 올린 뒤 모든 쿼리 대신 영향받는 목록만 다시 받음(프로필·장소 검색 제외). 여행지·장소 상세의 기록은 장소마다 전체 기록을 다시 받지 않고 기록 목록 하나를 함께 씀
- 성능: 프로필 사진을 서명 주소가 바뀔 때마다 다시 받지 않도록 파일 경로로 캐시
- 메모리: 사진을 줄인 뒤 네이티브 이미지를 GC를 기다리지 않고 바로 놓음(사진 10장 저장 때 최대 메모리 감소)
- 날씨 불러오기에 10초 제한. 연결이 느리면 버튼이 오래 돌기만 하던 문제
- 보안: 새로 설치할 때 만드는 저장소(MMKV) 암호 키를 16진수 16자(64비트)에서 96비트로. 기존 키는 그대로 읽어 씀
- 보안: 암호 키와 복구 코드의 난수를 `getRandomBytes` 대신 `getRandomValues`로. `getRandomBytes`는 개발 빌드에서 네이티브 동기 호출 훅이 없으면 `Math.random`으로 대신함(공통 `secureRandomBytes`)
- 공통화: 기록·장소·여정 폼, 내보내기, 둘러보기, 여정 체크리스트 만들기, 도착 알림, 현장 인증이 각자 쓰던 ref 잠금을 `useSubmitLock`으로 모음
- 프로필 편집도 다른 입력 화면처럼 고친 내용을 두고 나가려 하면 먼저 물음
- 접근성: 로그인 화면 앱 아이콘의 대체 텍스트가 예전 아이콘(계단식 피라미드)을 설명하던 것을 지금의 보물 지도로 바로잡음

## 2.13.0 - 미출시

- 버그: 서버 목록(장소·기록·체크리스트·여정·현장 인증)이 1,000건에서 말없이 잘리던 문제(Supabase API의 한 번 조회 상한). 마지막으로 받은 id 다음부터 1,000행씩 끝까지 받아(위치 기준이 아니라 키 기준) 읽는 사이 다른 기기가 지워도 행이 빠지지 않고, 화면 순서는 앱에서 맞춤. 사진 서명 주소와 파일 삭제도 100개씩 나눠 보냄. 장소·계정을 지울 때 사진이 많아도 파일이 남지 않음
- 버그: 한 기기에서 로그아웃하면 같은 계정의 다른 기기도 모두 로그아웃되던 문제(Supabase 기본값 `global`). 이 기기만 로그아웃하고, 끊겨 있어도 기기에서는 바로 로그아웃됨
- 보안: 입력 길이 상한을 앱 검증과 DB 제약에 같은 값으로 둠(제목 100, 날씨·교통·숙소 200, 주소 300, 메모와 긴 글 2,000자, 태그 20개·동행 50명·한 개 30자, 여정 여행지 60곳). 입력 칸이 넘치게 칠 수 없고, 태그·동행이 다 차면 입력 칸을 막고 안내함. 이미 저장된 값은 DB가 검사하지 않고(`not valid`), 그런 값 때문에 저장되지 않으면 태그·동행 칸에 이유를 보여 줌. 상한을 넘는 동행 추천은 숨기고, 검색에서 받은 긴 주소는 글자(코드 포인트) 단위로 잘라 이모지가 쪼개지지 않음
- 보안: 비밀번호를 바꾸면 다른 기기의 로그인을 끊고, 복구 코드로 재설정하면 그 계정의 모든 로그인을 끊음. 서버의 최소 비밀번호 길이를 앱과 같은 8자로(`config.toml`, 기본값 6)
- 품질: Edge Function을 Deno 없이 supabase-js 타입으로 검사하는 `pnpm run typecheck:functions`를 CI에 더함

## 2.12.0 - 미출시

- 경량화: 아이콘을 패키지 입구 대신 `shared/ui/icons.ts`에서 쓰는 43개만 하나씩 가져옴. Lucide 아이콘 4,712개가 모두 들어가던 약 2.1MB가 빠져 iOS 번들(Hermes)이 11.4MB → 9.0MB(−21%), 압축 전 JS가 7.9MB → 5.9MB(−26%). 앱을 열 때 아이콘 모듈 4,712개를 실행하지 않음. 패키지 입구에서 가져오면 ESLint가 막음
- 경량화: 본문 글꼴(유앤피플 고딕 UNI)에서 화면 표시에 쓰지 않는 TrueType 힌팅과 닿을 수 없는 글리프만 빼 2.5MB → 1.2MB. 글자 12,249개의 모양·간격과 `kern` 표는 원본과 같음(`scripts/fonts/build-body-font.py`, 제목 글꼴과 같은 방식)
- 경량화: 영문 원어명 글꼴을 굵기 경로(`/400Regular`)에서 가져와 쓰지 않는 기울임꼴(104KB)을 앱에서 뺌
- 문서: 개발 문서의 `ink` 색 값이 예전 값(`#1a254f`)이던 것을 실제 값(`#2a2233`)으로, 아이콘·글꼴 가져오기 규칙

## 2.11.0 - 미출시

- 버그: 검색 화면이 서버 검색(새 장소)을 기다리는 동안 도감·내 장소 결과까지 가리고, 글자를 칠 때마다 로딩 화면이 깜박이던 문제. 바로 찾은 결과는 늘 보이고 서버 결과 자리에만 "새 장소를 찾는 중입니다."를 보여 줌
- 버그: 여권 공유를 빠르게 두 번 누르면 공유 창이 두 번 뜨던 문제(상태로만 막아 다음 렌더 전의 누름을 놓침). 여권·엽서 공유를 ref로 잠그는 `useCaptureShare`로 통일
- 버그: 계정 삭제 때 사진이 1,000장을 넘으면 나머지 파일이 저장소에 남던 문제(Supabase API는 한 번에 1,000행까지). 1,000행씩 끝까지 읽어 지우고, 파일을 다 지우지 못하면 계정을 남겨 다시 시도하게 함
- 버그: 로그아웃해도 기기의 서버 데이터 사본이 남던 문제. 서버·데모 백엔드가 로그아웃을 마치기 전에 구독자에게 먼저 알려 떠나는 계정을 잃고 지우기를 건너뛰었음. 계정 삭제도 같은 이유로 그 계정의 보낼함·사본·업로드 대기 사진이 기기에 남았음
- 검색: 검색어를 바꾸는 동안(디바운스) 지난 검색어의 서버 결과를 보여 주지 않고, 도감에 없는 말이어도 서버 결과에 "새 장소로 추가" 제목을 붙임
- 개인정보 처리방침을 지금 동작(아이디 가입, 프로필, 현장 인증 위치, 복구 코드, 도착 알림의 백그라운드 위치)대로 다시 쓰고 MY에 개인정보 처리방침·출처·라이선스 링크를 둠(App Store 심사 기준 5.1.1)
- 메모리: 서버 연결 확인과 로그아웃의 5초 제한 타이머를 끝나면 지움(호출마다 남던 타이머). 오프라인 보낼함이 백그라운드로 보낸 작업의 결과를 쌓아 두지 않음. 공통 `withTimeout`
- 테스트: Jest가 끝날 때 "작업자가 정상 종료되지 않음" 경고를 내던 원인(위 타이머, 테스트용 쿼리 캐시의 정리 타이머)을 없앰. 검색 화면·여권 공유·MY 링크·계정 삭제 페이지 읽기 테스트 추가
- 공통화: 외부 링크와 지도 앱 열기를 `openLink`·`openInMaps`로 모음(여행지·장소 상세, 기록 작성, MY)

## 2.10.0 - 미출시

- 글꼴 교체: 한글 경기천년바탕 → 제목·굵은 본문 한글재민체 3.0, 본문 유앤피플 고딕 UNI. 경기천년바탕은 원문에 재배포를 허락하는 문구가 없어, 공개 저장소에 파일을 둘 수 있는 SIL OFL 글꼴로 바꿈. 영문 원어명 Sorts Mill Goudy는 그대로
- 한글재민체 3.0은 한글 2,350자만 그리고 나머지는 빈칸이라, 그린 글자만 남기고 빠진 한글은 유앤피플 고딕 UNI로 채운 제목 글꼴(NewWorld Title)을 만들어 넣음. 사용자가 쓴 제목에 드문 글자가 있어도 빈칸 대신 본문 글꼴로 보임(`scripts/fonts/build-title-font.py`)
- 유앤피플 고딕은 굵기가 하나뿐이라 굵은 본문은 제목 글꼴로 구분함
- 두 글꼴 모두 공유마당 공식 원본(이용조건 OFL)에서 받고 라이선스 원문을 각 글꼴 폴더의 `LICENSE.txt`에 둠. 글꼴 파일은 제목 약 1.8MB·본문 약 2.5MB(이전 약 7.5MB)
- 개발 문서의 글꼴 표가 예전 글꼴(고운바탕·고운돋움·Marcellus)로 남아 있던 것을 실제 글꼴로 고침
- README 글꼴 표와 출처

## 2.9.0 - 미출시

- 글꼴 교체: 제목 고운바탕·본문 고운돋움 → 제목·본문 모두 경기천년바탕(Regular·Bold, 굵은 본문도 이 파일), 영문 원어명 Marcellus → Sorts Mill Goudy
- 경기천년바탕은 수정할 수 없는 글꼴이라 배포된 woff의 압축만 풀어 원래 OTF로 앱에 넣음(앱은 woff를 읽지 못함)
- README에 글꼴 표와 출처

## 2.8.4 - 미출시

- 앱 아이콘·스플래시·파비콘을 보물 지도로: game-icons.net의 Lorc “Treasure map”(CC BY 3.0, 금색 #b8862b로 칠함). 원본 SVG를 `assets/brand/treasure-map.svg`에 두고 `pnpm run assets`(`scripts/generate-assets.mjs`)가 계단 피라미드 대신 이 그림으로 iOS 아이콘, 안드로이드 적응형 전경·단색, 알림 아이콘, 스플래시, 웹 파비콘을 만듦. 바탕색(#2a2233)과 지도 핀은 그대로. 로그인 화면의 아이콘도 같은 그림
- README 출처 표에 아이콘을 더함

## 2.8.3 - 미출시

- 출처: 여행지 상세의 '자료 출처'(참고 자료 링크·사진 저작자)를 걷어 내고 README 출처 링크 하나만 둠. 여행지별 사진·참고 자료 목록은 `docs/credits.md`로 옮기고 `pnpm credits`로 데이터에서 만들며, 어긋나면 테스트가 실패함. README에 출처 표(사진·참고 자료·OpenStreetMap·Open-Meteo·글꼴)를 더함
- 정리: 슬라이스 공개 API에서 다른 슬라이스가 쓰지 않는 내보내기를 뺌(쿼리 키 `tripKeys`·`recordKeys`·`checkinKeys`·`profileKeys`, 여행지 타입, 뱃지·인증·도착 알림 내부 값 등). 파일 안에서만 쓰는 값의 export도 뗌
- 정리: 쓰지 않는 `mythSpaceOf`·`MYTH_SPACE_LABELS`(뱃지는 `MYTH_SPACES`를 바로 씀)와 `ScreenSpacer`, 테스트 목(mock)에 남아 있던 `mythSpaceOf`
- 의존성: supercluster 9가 타입을 직접 싣고 있어 `@types/supercluster`(v7용) 삭제
- 점검: AppState·NetInfo 리스너와 인증 구독은 모두 해제 함수로 정리됨, 코드 중복 0.21%

## 2.8.2 - 미출시

- 버그: 기기에 저장된 기록 작업에 장소·방문일이 빠져 있으면 오프라인으로 앱을 열 때 기록 정렬에서 예외가 나던 문제. 기록 작업은 장소·방문일, 새 사진의 파일 이름, 남길 사진의 id·주소까지 있을 때만 남김
- Dependabot: Expo SDK가 버전을 정하는 패키지(`expo*`, `react`, `react-native*` 등)는 Dependabot에서 빼고 `npx expo install --fix`로만 올림. JS 라이브러리(TanStack Query, zustand, Tamagui 등)는 그대로 받음
- 문서: README 버전 배지, 개발 문서에 의존성 갱신·저장값 읽기 안내

## 2.8.1 - 미출시

- 버그: 기기에 저장된 오프라인 보낼함·스냅숏이나 마지막 세션이 깨졌으면 로그인(오프라인으로 앱 열기)에서 예외가 나 막히던 문제. 작업 종류마다 필요한 내용이 있는 작업만 남기고, 스냅숏은 칸의 원소 모양까지 맞을 때만 쓰며, 세션은 모양이 다르면 없는 것으로 봄
- 공통화: 저장값을 안전하게 읽는 `parseStoredJson`·`isRecord`를 `shared/lib`에 두고 도착 알림(2곳)과 위 세 곳이 함께 씀. 도착 알림 기록은 시각이 숫자인 항목만 읽음
- 메모리 점검: 앱 상태·세션 구독은 모두 정리 함수에서 해제됨을 확인

## 2.8.0 - 미출시

- Dependabot: npm 패키지 매주(Expo·React Native는 한 묶음), GitHub Actions 매월 업데이트 PR
- 글꼴: 본문을 운영체제 글꼴에서 고운돋움으로 바꿔 제목(고운바탕)과 한 가족으로 맞춤. 굵은 본문은 운영체제 글꼴의 굵은 체
- 버그: 데모 모드에서 사진을 붙인 기록이 저장되지 않던 문제(사진 목록을 그대로 넘겨 순서 번호가 최대 크기로 들어감). 사진은 불러올 때부터 긴 변 1920px로 줄여 메모리 사용도 줄임
- 버그: 로그아웃·계정 삭제·계정 전환 뒤에도 도착 알림의 백그라운드 위치 감시가 이전 계정 기준으로 계속 돌던 문제. 세션이 없어지거나 바뀌면 끄고, 위치를 기다리던 등록이 그 뒤에 다시 켜지지 않게 하며, 꺼진 뒤 남은 지역은 알리지 않고 멈춤
- 지역 감시를 지원하지 않는 기기에서 도착 알림을 켜면 막연한 오류 대신 이 기기에서는 쓸 수 없다고 안내
- 버그: 기록 목록을 받기 전에 다른 변경을 하면 오프라인 사본의 장소별 기록 수가 0이 되던 문제. 기록 한 건만 받아 둔 것을 전체 목록으로 오인하지 않음
- 장소 저장과 데이터 내보내기를 빠르게 두 번 눌러도 한 번만 실행, 내보내는 동안 버튼에 진행 중 표시
- 전체 JSON 백업에 현장 인증 스탬프 포함. 끊긴 채로 받지 못한 목록이 있으면 불완전한 파일을 만들지 않고 안내
- 장소 수정 화면을 링크로 바로 열었을 때 저장 후 장소 화면으로 이동
- 읽거나 JPEG로 만들 수 없는 사진은 원본을 올리지 않고 다른 사진을 고르라고 안내(파일 쓰기 실패는 그대로 알림)
- 여행지 사진을 WebP로 바꿔 7.3MB에서 4.7MB로 줄임
- E2E 전용 시뮬레이터(`NewWorld E2E`, iOS 26)에서 Release 빌드로 실행해 평소 쓰는 시뮬레이터의 데이터를 지우지 않음
- 오래된 E2E 시나리오(키보드, 화면 아래 버튼, 여행지 수, 알림 권한 창의 '허용 안 함'을 누르던 문제)를 고쳐 전체 통과
- README에 MY·프로필 편집·복구 코드·도착 알림 화면 추가

## 2.7.0 - 미출시

- 복구 코드: 가입할 때 한 번 보여 주는 12자 코드로 비밀번호를 잊어도 재설정(쓴 코드는 버리고 새 코드 발급), MY에서 다시 발급, 5번 틀리면 15분 잠금
- 서버: 코드 해시는 API에 노출되지 않는 `private` 스키마에 두고, 확인은 서비스 키 전용 함수와 Edge Function `recover-account`가 맡음
- 여권과 뱃지 공유 카드에 프로필 사진
- 프로필 편집 화면 테스트(불러오기 실패, 중복 저장 방지, 사진 지우기, 닉네임 검사)
- 입력 폼에서 키보드의 다음 키로 다음 칸에 초점을 옮기고 마지막 칸의 완료 키로 제출
- 로그인하지 않았을 때 보호된 화면에서 항상 로그인 화면으로 돌아가도록 지정
- 로컬 Supabase 서버 E2E를 아이디 가입·복구 코드·비밀번호 변경 흐름으로 바꿔 전체 통과

## 2.6.0 - 미출시

- 이메일 없이 아이디로 가입·로그인(서버에서는 앱 전용 주소로 바꿔 Supabase Auth 사용, 메일 인증 끔)
- 프로필: 닉네임, 본명(본인만 보임), 프로필 사진. MY 상단 프로필 카드와 프로필 편집 화면
- 여권과 뱃지 공유 카드에 닉네임 표시
- 메일로 하던 비밀번호 찾기를 없애고 MY에서 지금 비밀번호를 확인한 뒤 변경
- 데모 모드도 비밀번호를 확인(솔트를 붙인 SHA-256 해시로만 저장), 같은 아이디 중복 가입 방지
- 데모 모드의 장소와 기록을 계정별로 나눔: 예시 데이터는 둘러보기 계정에만 있고 가입한 계정은 빈 상태로 시작, 한 계정을 지워도 다른 계정은 그대로
- 서버: `profiles` 테이블과 비공개 `avatars` 버킷, 가입 시 프로필을 만드는 트리거, 계정 삭제 때 프로필 사진도 삭제

## 2.5.0 - 미출시

- 근처 여행지 도착 알림: 아직 인증하지 않은 가까운 여행지 19곳의 3km 안에 들어가면 로컬 알림, 누르면 여행지 화면으로 이동(MY에서 켜기, 위치 '항상 허용' 필요)
- 멀리 이동하면 현재 위치를 둘러싼 50km 갱신 지역을 벗어날 때 지켜볼 여행지를 다시 고름
- 같은 곳 알림은 12시간에 한 번
- 축하 창에서 바로 뱃지 카드 공유
- 지도 하단 시트에 현장 인증 필터, 고르면 인증한 곳이 모두 보이도록 지도를 맞춤
- 접근성: 인증 결과와 축하 창 전환을 화면 낭독기로 안내, 뱃지 카드 제목 역할

## 2.4.0 - 미출시

- 신화 코스 3개: 저승 순례, 잃어버린 낙원, 아메리카 신들의 길(코스 완주 뱃지 포함 뱃지 21종)
- 신화 속 공간과 실존 유적·다른 전승을 잇는 전설 연결 8개
- 받은 뱃지를 카드 이미지로 미리 보고 공유
- 세계 지도에서 현장 인증한 곳은 체크가 붙은 핀으로 표시
- 위치를 오래 받지 못하면 마지막 위치를 쓰고, 이미 인증한 곳은 축하 대신 날짜를 안내

## 2.3.0 - 미출시

- 현장 인증: 여행지(환상 세계는 현실의 연고지) 3km 안에서 위치로 인증하면 여행 여권에 스탬프
- 기념 뱃지 18종: 첫 발자국, 스탬프 수집가(5·10·25), 전설을 걷다, 전설의 기록자, 다섯 대륙, 코스 완주 6종
- 신화 모험 뱃지 5종: 신화의 문, 낙원을 찾아서, 저승 순례자, 신들의 거처, 신화 대모험
- 신화 속 공간 10곳 추가: 에덴 동산, 딜문, 아아루, 하데스의 명계, 발할라, 요미노쿠니, 시발바, 아스틀란, 이스, 니라이카나이(환상 세계 30곳)
- 여행지 분류: 환상 세계는 신화·전설, 실존 유적은 역사(신화·전설이 얽힌 곳, 얽힌 이야기 표시)·사실로 나누고 필터·카드·상세 태그·검색에 반영
- 탭 소개 문구를 '역사가 남아 지금도 찾아갈 수 있는 곳', '신화와 전설로만 닿을 수 있는 곳'으로 변경
- 인증 직후 스탬프와 새 뱃지를 보여 주는 축하 화면, 여권의 뱃지 모음과 진행도
- 여권 스탬프를 현장 인증, 기록만, 미방문으로 구분
- 데모 모드 전용 인증 버튼(현장에 있는 것으로 처리하고 '데모 인증'으로 표시)

## 2.2.0 - 미출시

- 제목을 고운바탕, 여행지 영문 원어명을 Marcellus로 표시(본문은 시스템 글꼴 유지)
- 실존·환상 탭의 오늘의 여행지
- 여행지 엽서 미리보기와 이미지 공유
- 글꼴을 불러올 때까지 스플래시 유지, 실패하면 시스템 글꼴로 계속

## 2.1.0 - 미출시

- 전설의 현장: 전설과 실제 장소 연결, 추천 코스 6개
- 여정: 여행지를 순서대로 묶어 경로 지도와 여정별 체크리스트로 연결
- 여행 여권: 여행지별 스탬프와 공유 이미지
- 시대순 연대표, 저작권이 끝난 원전 읽기 링크, 공유 딥링크
- 가까운 순 정렬, 현장 도착 시 바로 기록
- 비용 통화 선택, 가고 싶어요 필터, 지도 핀 요약에 사진과 소개 추가
- 하트를 꺼도 내 여행지에 남던 문제와 상세 화면 스크롤 겹침 수정
- 데모 모드의 둘러보기 버튼, 앱을 꺼도 유지되는 데모 데이터

## 2.0.0 - 미출시

유적지·환상 세계 여행 앱 **신세계**로 전환했습니다.

- 실존 유적 25곳, 환상 세계 20곳을 수록한 여행지 도감과 실존·환상 탭
- 하단 탭(실존, 환상, 지도, 기록, MY)으로 서랍 메뉴 대체
- 여행지 상세: 소개, 볼거리, 가기 좋은 때, 여행 팁, 전승의 원전, 현실의 연고지, 자료·사진 출처
- 가고 싶어요, 다녀옴 표시, 도감 달성률
- 실존 여행 기록(날씨, 기온, 교통, 숙소, 비용)과 상상 여행기(들어간 길, 만난 존재, 가져온 것)
- 세계 장소 검색(OpenStreetMap Photon)으로 Kakao 로컬 API 대체
- 유적 여행·환상 여행 체크리스트
- 물때, 채비, 미끼, 수온, 맛집 기록 제거
- 지도, 사진, 오프라인 저장, 동기화, 통계, 내보내기, 다크 모드는 유지

## 1.0.0 - 미출시

- 낚시·맛집 기록 앱 낚고먹고 초기 버전
