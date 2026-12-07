// 여행 경비에 쓰는 통화 목록과 금액 표시 도우미입니다.

/**
 * 고를 수 있는 통화 코드(ISO 4217). `as const`를 붙이면 타입이 string[]이 아니라
 * 'KRW' | 'USD' …처럼 정확한 글자 묶음(리터럴 유니언)으로 잡혀, 오타를 타입 검사가 잡아 줍니다.
 */
export const CURRENCIES = ['KRW', 'USD', 'EUR', 'JPY', 'CNY', 'GBP'] as const;

/** 통화 코드 → 한국어 단위. Record<string, string>은 "열쇠도 값도 문자열인 객체"라는 뜻입니다. */
export const CURRENCY_LABELS: Record<string, string> = {
  KRW: '원',
  USD: '달러',
  EUR: '유로',
  JPY: '엔',
  CNY: '위안',
  GBP: '파운드',
};

/**
 * 금액을 '12,000원'처럼 보여 줍니다. toLocaleString('ko-KR')이 세 자리마다 쉼표를 넣고,
 * 목록에 없는 통화는 `??`(값이 없을 때만 오른쪽을 씀)로 ' THB'처럼 코드를 그대로 붙입니다.
 */
export const formatMoney = (amount: number, currency: string) =>
  `${amount.toLocaleString('ko-KR')}${CURRENCY_LABELS[currency] ?? ` ${currency}`}`;
