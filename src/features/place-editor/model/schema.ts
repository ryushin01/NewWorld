import { z } from 'zod';
import type { PlaceInput } from '@/shared/api';
import { LIMITS } from '@/shared/config';

/** 장소 저장 입력 검사. 글자 수 상한은 DB 제약과 같은 LIMITS를 씁니다. */
export const placeSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, '장소 이름을 입력해 주세요.')
    .max(LIMITS.title, `${LIMITS.title}자 이내로 입력해 주세요.`),
  // 실존 장소(real)와 환상 속 장소(fantasy) 중 하나입니다.
  kind: z.enum(['real', 'fantasy']),
  // 검색·지도에서 받아 오는 값이라 입력 칸이 없으므로 넘치면 잘라 저장합니다.
  // DB(char_length)처럼 글자(코드 포인트) 단위로 잘라 이모지 같은 글자가 반으로 쪼개지지 않게 합니다(Array.from).
  address: z.string().transform((value) => Array.from(value).slice(0, LIMITS.address).join('')),
  // 좌표는 지도·검색에서 받아 오는 값입니다.
  latitude: z.number(),
  longitude: z.number(),
  memo: z.string().max(LIMITS.longText, `${LIMITS.longText}자 이내로 입력해 주세요.`),
  // 태그는 글자 수와 개수 둘 다 상한이 있습니다.
  tags: z
    .array(z.string().max(LIMITS.tagLength, `태그는 ${LIMITS.tagLength}자 이내로 입력해 주세요.`))
    .max(LIMITS.tags, `태그는 ${LIMITS.tags}개까지 넣을 수 있습니다.`),
  // 카탈로그(내장 여행지)에서 저장한 장소면 그 id, 직접 만든 장소면 null입니다.
  catalogId: z.string().nullable(),
  // "가고 싶어요" 하트 여부입니다.
  wishlisted: z.boolean(),
  // satisfies로 이 스키마가 PlaceInput 모양과 맞는지 검사합니다. 칸이 빠지거나 타입이 다르면 여기서 오류가 납니다.
}) satisfies z.ZodType<PlaceInput>;
