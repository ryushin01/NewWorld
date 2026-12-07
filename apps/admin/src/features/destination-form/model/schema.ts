import { z } from 'zod';
import { LIMITS, LORES_BY_REALM, loreSchema, realmSchema, slugSchema } from '@admin/shared/api';

/** 선택 칸: 앞뒤 공백을 지우고 길이만 봅니다. */
const text = (max: number, label: string) =>
  z.string().trim().max(max, `${label}은(는) ${max}자 이하로 적어 주세요.`);
/** 필수 칸: 선택 칸 규칙에 빈 값 금지를 더합니다. */
const required = (max: number, label: string) =>
  text(max, label).min(1, `${label}을(를) 입력해 주세요.`);
/** 숫자 입력이 비면 NaN이 되어 error 문구가 나옵니다. */
const coordinate = (min: number, max: number, label: string) =>
  z
    .number({ error: `${label}를 숫자로 입력해 주세요.` })
    .min(min, `${label}는 ${min}~${max} 사이입니다.`)
    .max(max, `${label}는 ${min}~${max} 사이입니다.`);

export const destinationFormSchema = z
  .object({
    id: slugSchema,
    realm: realmSchema,
    lore: loreSchema,
    name: required(LIMITS.destinationName, '이름'),
    originalName: text(LIMITS.originalName, '원어 이름'),
    tagline: required(LIMITS.tagline, '한 줄 소개'),
    group: required(LIMITS.group, '묶음'),
    location: text(LIMITS.location, '지역'),
    era: text(LIMITS.era, '시대'),
    latitude: coordinate(-90, 90, '위도'),
    longitude: coordinate(-180, 180, '경도'),
    overview: text(LIMITS.overview, '소개'),
  })
  // 세계와 분류의 짝을 맞춥니다. path로 오류를 분류 칸에 붙입니다.
  .refine((value) => LORES_BY_REALM[value.realm].includes(value.lore), {
    path: ['lore'],
    message: '실존 유적은 역사·사실, 환상 세계는 신화·전설 중에서 고릅니다.',
  });

export type DestinationFormValues = z.infer<typeof destinationFormSchema>;
