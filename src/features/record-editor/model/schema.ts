// 여행 기록 폼의 검사와, 폼 값 ↔ 저장 값 변환입니다.
// 숫자 칸도 입력 중에는 글자로 다루고(빈칸, '1,000' 허용) 저장할 때 숫자로 바꿉니다.

import { z } from 'zod';
import type { PlaceKind, RecordInput, TripRecord } from '@/shared/api';
import { LIMITS } from '@/shared/config';
import { parseOptionalNumber, withParticle } from '@/shared/lib';

/** 비어 있으면 통과, 아니면 숫자이고 범위 안이어야 합니다. */
const optionalNumber = (label: string, min: number, max: number) =>
  z.string().refine(
    (value) => {
      // 비어 있으면 통과합니다(선택 입력).
      if (!value.trim()) return true;
      const parsed = parseOptionalNumber(value);
      // 숫자가 아니거나 범위 밖이면 아래 message가 오류 문구로 나옵니다.
      return parsed !== null && parsed >= min && parsed <= max;
    },
    { message: `${withParticle(label, '은/는')} ${min}에서 ${max} 사이 숫자로 입력해 주세요.` },
  );

/** 글자 수 상한만 거는 문자열 칸입니다. */
const text = (max: number) => z.string().max(max, `${max}자 이내로 입력해 주세요.`);

export const recordFormSchema = z.object({
  // 날짜는 ISO 문자열로 다룹니다. 숫자 칸(인원·기온·비용)은 위 optionalNumber로 글자 상태에서 검사합니다.
  visitedAt: z.string(),
  title: text(LIMITS.title),
  memo: text(LIMITS.longText),
  // 인원은 1~100명이며 비워도 됩니다.
  partySize: optionalNumber('인원', 1, 100),
  // 동행은 이름 하나의 길이와 사람 수 모두 상한이 있습니다.
  members: z
    .array(text(LIMITS.tagLength))
    .max(LIMITS.members, `동행은 ${LIMITS.members}명까지 넣을 수 있습니다.`),
  // 별점은 숫자이고, 아직 정하지 않았으면 null입니다.
  rating: z.number().nullable(),
  weather: text(LIMITS.shortText),
  // 기온은 -60~60℃ 범위입니다.
  temperature: optionalNumber('기온', -60, 60),
  transport: text(LIMITS.shortText),
  lodging: text(LIMITS.shortText),
  // 비용은 0 이상, 최대 10억까지입니다.
  cost: optionalNumber('비용', 0, 1000000000),
  // 통화 코드(KRW 등)는 칩에서 고르므로 글자 검사만 합니다.
  currency: z.string(),
  highlights: text(LIMITS.longText),
  gateway: text(LIMITS.longText),
  encounters: text(LIMITS.longText),
  souvenir: text(LIMITS.longText),
});

/** 입력 칸의 글자 수 상한. 스키마와 같은 값을 칸에도 걸어 넘치게 칠 수 없게 합니다. */
export const RECORD_TEXT_LIMITS = {
  title: LIMITS.title,
  memo: LIMITS.longText,
  partySize: 3,
  weather: LIMITS.shortText,
  temperature: 6,
  transport: LIMITS.shortText,
  lodging: LIMITS.shortText,
  cost: 13,
  highlights: LIMITS.longText,
  gateway: LIMITS.longText,
  encounters: LIMITS.longText,
  souvenir: LIMITS.longText,
} as const;

/** z.infer는 스키마에서 타입을 뽑아내 타입과 검사를 따로 적지 않게 합니다. */
export type RecordFormValues = z.infer<typeof recordFormSchema>;

/** 새 기록의 기본값입니다. 통화는 원화(KRW)로 시작합니다. */
const EMPTY: Omit<RecordFormValues, 'visitedAt'> = {
  title: '',
  memo: '',
  partySize: '',
  members: [],
  rating: null,
  weather: '',
  temperature: '',
  transport: '',
  lodging: '',
  cost: '',
  currency: 'KRW',
  highlights: '',
  gateway: '',
  encounters: '',
  souvenir: '',
};

/** 저장된 기록을 폼 값으로 바꿉니다. 새 기록이면 빈 값과 지금 시각으로 시작합니다. */
export const toFormValues = (record?: TripRecord): RecordFormValues => {
  // 새 기록은 지금 시각을 방문 시각으로 시작합니다.
  if (!record) return { ...EMPTY, visitedAt: new Date().toISOString() };
  return {
    visitedAt: record.visitedAt,
    title: record.title,
    memo: record.memo,
    // 숫자를 입력 칸용 글자로 바꿉니다(값이 없으면 빈 글자).
    partySize: record.partySize?.toString() ?? '',
    members: record.members,
    rating: record.rating,
    weather: record.weather,
    temperature: record.temperature?.toString() ?? '',
    transport: record.transport,
    lodging: record.lodging,
    cost: record.cost?.toString() ?? '',
    currency: record.currency,
    highlights: record.highlights,
    gateway: record.gateway,
    encounters: record.encounters,
    souvenir: record.souvenir,
  };
};

/** 분류에 맞지 않는 항목은 비워서 저장합니다. 장소 분류가 바뀐 기록의 값이 섞이지 않게 합니다. */
export const toRecordInput = (
  placeId: string,
  kind: PlaceKind,
  values: RecordFormValues,
): RecordInput => {
  // 실존 장소 전용 칸(날씨·교통·숙소·비용 등)과 환상 장소 전용 칸(들어간 길·만난 존재·가져온 것)을 분류로 가릅니다.
  const real = kind === 'real';
  return {
    placeId,
    visitedAt: values.visitedAt,
    // 앞뒤 공백을 지우고 저장합니다.
    title: values.title.trim(),
    memo: values.memo.trim(),
    // 입력 글자를 숫자로 바꿉니다(빈 칸은 null).
    partySize: parseOptionalNumber(values.partySize),
    members: values.members,
    rating: values.rating,
    weather: real ? values.weather.trim() : '',
    temperature: real ? parseOptionalNumber(values.temperature) : null,
    transport: real ? values.transport.trim() : '',
    lodging: real ? values.lodging.trim() : '',
    cost: real ? parseOptionalNumber(values.cost) : null,
    currency: values.currency,
    highlights: real ? values.highlights.trim() : '',
    // 반대로 환상 장소 전용 칸은 실존 장소일 때 비웁니다.
    gateway: real ? '' : values.gateway.trim(),
    encounters: real ? '' : values.encounters.trim(),
    souvenir: real ? '' : values.souvenir.trim(),
  };
};
