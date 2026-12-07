import { z } from 'zod';
import { LIMITS } from '@/shared/config';

export const tripSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, '여정 이름을 입력해 주세요.')
      .max(LIMITS.title, `${LIMITS.title}자 이내로 입력해 주세요.`),
    // 'YYYY-MM-DD' 글자이며, 정하지 않으면 null입니다.
    startDate: z.string().nullable(),
    endDate: z.string().nullable(),
    stops: z
      .array(z.string())
      .min(1, '여행지를 한 곳 이상 넣어 주세요.')
      .max(LIMITS.stops, `여행지는 ${LIMITS.stops}곳까지 넣을 수 있습니다.`),
    memo: z.string().max(LIMITS.longText, `${LIMITS.longText}자 이내로 입력해 주세요.`),
  })
  // 두 날짜가 모두 있을 때만 순서를 봅니다. 'YYYY-MM-DD' 글자는 비교 연산자로 날짜 순서를 바로 비교할 수 있습니다.
  .refine((trip) => !trip.startDate || !trip.endDate || trip.startDate <= trip.endDate, {
    path: ['endDate'],
    message: '돌아오는 날은 출발일 이후여야 합니다.',
  });

export type TripFormValues = z.infer<typeof tripSchema>;

/** 들를 곳 하나를 앞(-1)이나 뒤(+1)로 옮깁니다. 순서를 바꿀 수 없는 위치면 같은 배열을 그대로 돌려줍니다. */
export const moveStop = (stops: string[], index: number, delta: -1 | 1) => {
  // 옮겨 갈 자리의 번호입니다.
  const target = index + delta;
  if (target < 0 || target >= stops.length) return stops;
  // 원본 배열을 바꾸지 않으려고 복사본에서 맞바꿉니다.
  const next = [...stops];
  // 구조 분해로 두 원소를 맞바꾸는 짧은 문법입니다.
  [next[index], next[target]] = [next[target], next[index]];
  return next;
};
