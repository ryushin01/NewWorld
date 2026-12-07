// 서버·네트워크 오류를 사용자에게 보여 줄 한국어 문장으로 바꾸는 곳입니다.
// 오류 객체의 모양은 Supabase·fetch·우리 코드마다 달라서, 여기 한곳에서 판단합니다.

// isRecord는 "평범한 객체인지" 확인하는 타입 가드입니다. 통과하면 TypeScript가 속성을 읽게 해 줍니다.
import { isRecord } from './stored-json';

/** 연결 문제일 때 공통으로 보여 줄 문장입니다. */
const NETWORK_MESSAGE = '네트워크 연결을 확인해 주세요.';

/**
 * [정규식, 문장] 쌍의 목록. 영어 오류 메시지에 정규식이 맞으면 그 한국어 문장을 씁니다.
 * 끝의 /i는 대소문자를 가리지 않는다는 표시입니다.
 */
const MESSAGES: [RegExp, string][] = [
  [/invalid login credentials/i, '아이디 또는 비밀번호가 맞지 않습니다.'],
  [/already registered/i, '이미 사용 중인 아이디입니다.'],
  [/unsupported photo format/i, '이 사진은 저장할 수 없는 형식입니다. 다른 사진을 골라 주세요.'],
  [
    /incomplete export/i,
    '아직 서버에서 받지 못한 자료가 있어 내보내지 않았습니다. 연결된 상태에서 다시 시도해 주세요.',
  ],
  [/invalid recovery code/i, '아이디 또는 복구 코드가 맞지 않습니다.'],
  [
    /recovery locked/i,
    '복구 코드를 여러 번 틀려 15분 동안 잠겼습니다. 잠시 후 다시 시도해 주세요.',
  ],
];

/**
 * 이름만 보고 "잠깐 끊긴 것"이라 판단할 수 있는 오류(Supabase 인증·함수 호출의 fetch 실패).
 * Set은 `has`로 빠르게 들어 있는지 확인할 수 있는 모음입니다.
 */
const TRANSIENT_NAMES = new Set(['AuthRetryableFetchError', 'FunctionsFetchError']);
/**
 * 브라우저·React Native·서버가 연결 문제를 알릴 때 쓰는 문구들. 토큰 만료(jwt expired)도
 * 새 토큰을 받은 뒤 다시 보내면 되므로 여기에 넣었습니다.
 */
const TRANSIENT_MESSAGE =
  /network request failed|failed to fetch|fetch failed|network error|load failed|timed? ?out|aborted|jwt expired/i;

/**
 * 연결이나 서버 상태 문제라 나중에 다시 보내면 성공할 수 있는 오류인지 판단합니다.
 * 오프라인 대기열(offline-backend)이 "다시 보낼지, 실패로 둘지"를 정할 때 씁니다.
 */
export const isTransientError = (error: unknown) => {
  // 문자열이나 null처럼 객체가 아닌 값은 속성을 읽을 수 없으니 바로 "아니다"로 끝냅니다.
  if (!isRecord(error)) return false;
  // 구조 분해 할당: 객체에서 필요한 속성만 같은 이름의 변수로 꺼냅니다. 타입은 모두 unknown입니다.
  const { name, message, status, code } = error;
  // typeof로 문자열인지 확인한 뒤에야 Set.has에 넘길 수 있습니다(unknown은 그대로 못 씀).
  if (typeof name === 'string' && TRANSIENT_NAMES.has(name)) return true;
  // PostgREST(Supabase 데이터 API)의 토큰 문제 코드. 다시 로그인·갱신하면 풀립니다.
  if (code === 'PGRST301' || code === 'PGRST303') return true;
  // 401(인증 만료)과 5xx(서버 쪽 문제)는 나중에 다시 보내면 성공할 수 있습니다.
  if (typeof status === 'number' && (status === 401 || status >= 500)) return true;
  // 마지막으로 메시지 글자를 정규식으로 봅니다.
  return typeof message === 'string' && TRANSIENT_MESSAGE.test(message);
};

/** 알 수 없는 오류를 화면에 보여 줄 한 문장으로 바꿉니다. fallback은 기본 매개변수라 생략하면 오른쪽 값이 쓰입니다. */
export const toErrorMessage = (
  error: unknown,
  fallback = '문제가 발생했습니다. 다시 시도해 주세요.',
) => {
  // 메시지가 문자열일 때만 꺼내고, 아니면 빈 글자로 둡니다.
  const message = isRecord(error) && typeof error.message === 'string' ? error.message : '';
  // find는 조건에 맞는 첫 원소를 돌려줍니다. `?.[1]`은 찾지 못하면(undefined) 에러 없이 undefined를 냅니다.
  const known = MESSAGES.find(([pattern]) => pattern.test(message))?.[1];
  if (known) return known;
  // 아는 문장이 없으면 연결 문제인지 보고, 그것도 아니면 일반 문장을 씁니다.
  return isTransientError(error) ? NETWORK_MESSAGE : fallback;
};
