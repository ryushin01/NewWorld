# API

별도 REST 서버는 없습니다. 앱과 어드민은 Supabase(Auth, Postgres + RLS, Storage)를 직접 쓰고, 서버 로직은 Edge Function 세 개입니다(`supabase/functions`). 데모 모드는 서버 없이 가상 데이터로 돕니다.

## Edge Function

세 함수 모두 `Authorization: Bearer <토큰>` 헤더를 씁니다. 오류는 `{ error: "메시지" }` JSON입니다.

| 함수              | 호출 시점 | 인증                                                  | 요청 본문                                         | 응답                                                                                    |
| ----------------- | --------- | ----------------------------------------------------- | ------------------------------------------------- | --------------------------------------------------------------------------------------- |
| `place-search`    | 로그인 후 | 로그인한 사용자 토큰(없으면 401)                      | `{ query }` 또는 `{ latitude, longitude }`        | 검색: `{ results }`(최대 15건). 좌표: `{ address }`. 값이 없으면 400, Photon 실패 502   |
| `delete-account`  | 로그인 후 | 로그인한 사용자 토큰(없으면 401)                      | 없음                                              | 본인의 기록 사진·프로필 사진 파일을 지운 뒤 사용자를 삭제(데이터는 외래 키로 함께 삭제) |
| `recover-account` | 로그인 전 | anon 키로 호출, 아이디와 복구 코드를 서비스 키로 확인 | 아이디(`^[a-z0-9_]{4,20}$`)·복구 코드·새 비밀번호 | 비밀번호를 바꾸고 쓴 코드를 새 코드로 교체, 다른 기기 로그인은 모두 끊음                |

- `place-search`는 OpenStreetMap 기반 Photon 공개 서버를 호출합니다(시간 제한 8초, 키 없음). 응답 정리는 `normalize.ts`
- `delete-account`는 Supabase API의 1,000행 상한 때문에 사진을 끝까지 나눠 읽습니다(`pages.ts`)
- 복구 코드는 12자(`ABCDEFGHJKMNPQRSTVWXYZ23456789`), 저장은 SHA-256 해시로만 합니다

## 테이블·저장소

`places`, `records`, `record_photos`, `checklist_items`, `trips`, `checkins`, `profiles`, 요약 뷰 `place_summaries`. 비공개 버킷 `record-photos`(경로 `{user_id}/{record_id}/{파일}`). 모든 테이블과 저장소에 RLS가 있어 본인 데이터만 접근합니다. 스키마의 원본은 `supabase/migrations`이며 마이그레이션·시드·RLS는 `pnpm run test:db`가 검사합니다.

## 클라이언트 접근

- 앱의 서버 접근은 `src/shared/api`에 있고, 목록은 1,000행씩 끝까지 읽습니다(`pages.ts`)
- 어드민(`apps/admin/src/shared/api`)은 데모 모드에서 시드(`demo/seed.ts`)와 브라우저 저장소를 씁니다
