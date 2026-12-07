import type { PlaceKind } from '@/shared/api';
import type { Destination } from './types';

/** 날짜 문자열을 같은 수로 바꾸는 간단한 해시(FNV-1a)입니다. 서버 없이도 같은 날에는 같은 여행지가 나옵니다. */
const hash = (text: string) => {
  // FNV-1a의 시작값과 곱하는 수(0x01000193)는 알고리즘이 정한 값입니다.
  let value = 0x811c9dc5;
  // for…of는 문자열을 글자 단위로 돕니다.
  for (const char of text) {
    // `^=`는 비트 XOR입니다. 글자 코드를 섞어 넣습니다.
    value ^= char.codePointAt(0) ?? 0;
    // Math.imul은 32비트 정수 곱셈, `>>> 0`은 결과를 0 이상의 32비트 정수로 맞춥니다.
    value = Math.imul(value, 0x01000193) >>> 0;
  }
  return value;
};

const dayKey = (date: Date) => `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;

/** 오늘의 여행지. 실존과 환상은 서로 다른 곳이 나오도록 세계 이름을 섞어 해시합니다. */
export const pickDaily = (destinations: Destination[], realm: PlaceKind, date = new Date()) => {
  const pool = destinations.filter((item) => item.realm === realm);
  if (pool.length === 0) return undefined;
  return pool[hash(`${dayKey(date)}:${realm}`) % pool.length];
};
