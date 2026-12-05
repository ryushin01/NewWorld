# 외부 연동

없거나 닿지 않아도 앱이 떠야 합니다(데모 모드·오프라인 동작). 비밀값은 이름만 적습니다.

| 연동                  | 용도                                                          | 설정                                                        | 없을 때                                                                                    |
| --------------------- | ------------------------------------------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Supabase              | 인증(아이디 가입), Postgres + RLS, 사진 저장소, Edge Function | `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY` | 데모 모드(가상 데이터, 기기 저장). 서버 프로젝트는 지금 일시 중지                          |
| Photon(OpenStreetMap) | 장소 검색·좌표→주소(Edge Function `place-search`이 호출)      | 키 없음                                                     | 공개 서버라 사용량 보장이 없음. 한국어 지명은 잘 찾지 못해 공개 배포 전에 교체             |
| Open-Meteo            | 기록의 날씨·기온(`src/shared/api/conditions.ts`)              | 키 없음                                                     | 버튼을 누를 때만 장소 좌표를 보냄. 무료 API는 비상업 조건                                  |
| Google Maps(Android)  | Android 지도                                                  | `GOOGLE_MAPS_ANDROID_API_KEY`                               | iOS는 Apple 지도를 써서 필요 없음. 웹 데모는 지도 자리에 안내(`react-native-maps.web.tsx`) |
| Sentry                | 앱 오류 수집(`src/_app/monitoring.ts`)                        | `EXPO_PUBLIC_SENTRY_DSN`                                    | 아무것도 하지 않음                                                                         |
| EAS                   | 앱 빌드·제출                                                  | EAS 환경 변수                                               | 로컬 `expo run:*` 빌드                                                                     |
| GitHub Pages          | 웹 데모·어드민 데모 배포                                      | `.github/workflows/deploy-web.yml`                          | —                                                                                          |

## 인증

Supabase Auth로 아이디(이메일 인증 끔) 가입·로그인합니다(`supabase/config.toml`, `npx supabase config push`). 비밀번호를 잊으면 복구 코드로 `recover-account`를 부릅니다. 데모 모드의 계정은 솔트를 붙인 SHA-256 해시로 기기에만 저장합니다.

## 출처 표기

여행지 도감의 출처·라이선스는 `docs/credits.md`(`pnpm run credits`로 갱신)와 `docs/development.md`의 '여행지 도감 자료'에 있습니다.
