import { z } from 'zod';
import { LIMITS, slugSchema } from '@admin/shared/api';

/** 코스 폼 검사. 문구는 그대로 입력칸 아래 오류로 보입니다. */
export const courseFormSchema = z.object({
  // 주소와 다른 데이터가 가리키는 ID라 영문 소문자·숫자·하이픈 형식만 받습니다.
  id: slugSchema,
  title: z
    .string()
    .trim()
    .min(1, '코스 이름을 입력해 주세요.')
    .max(LIMITS.courseTitle, `코스 이름은 ${LIMITS.courseTitle}자 이하입니다.`),
  summary: z
    .string()
    .trim()
    .min(1, '코스 소개를 입력해 주세요.')
    .max(LIMITS.courseSummary, `코스 소개는 ${LIMITS.courseSummary}자 이하입니다.`),
  // 코스에 담은 여행지 id 배열입니다(순서가 곧 들르는 순서).
  stops: z
    .array(z.string())
    .min(2, '여행지를 2곳 이상 담아 주세요.')
    .max(LIMITS.courseStops, `여행지는 ${LIMITS.courseStops}곳까지 담습니다.`)
    // refine: 기본 규칙으로 못 하는 검사를 직접 적습니다. Set으로 줄인 개수가 같으면 중복이 없습니다.
    .refine(
      (stops) => new Set(stops).size === stops.length,
      '같은 여행지를 두 번 담을 수 없습니다.',
    ),
});
export type CourseFormValues = z.infer<typeof courseFormSchema>;
