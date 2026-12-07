// 기기에 저장한 JSON을 안전하게 읽는 도우미 두 개입니다.

/**
 * 값이 없거나 깨졌으면 undefined를 돌려줍니다. 깨진 저장값 하나 때문에 로그인이나 앱 시작이 막히지 않게,
 * 모양 확인은 읽는 쪽이 isRecord·Zod 등으로 합니다.
 */
export function parseStoredJson(raw: string | null | undefined): unknown {
  // `== null`은 null과 undefined를 함께 걸러 내는 짧은 쓰임입니다.
  if (raw == null) return undefined;
  try {
    // JSON.parse는 any를 돌려줘 아무 검사 없이 쓰게 됩니다. unknown 변수에 담아 "확인한 뒤에 쓰라"고 표시합니다.
    const value: unknown = JSON.parse(raw);
    return value;
  } catch {
    return undefined;
  }
}

/**
 * 타입 가드: 돌려주는 타입 자리의 `value is …`가 true일 때 TypeScript가 value의 타입을 좁혀 줍니다.
 * 배열도 typeof가 'object'라 Array.isArray로 따로 뺍니다.
 */
export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
