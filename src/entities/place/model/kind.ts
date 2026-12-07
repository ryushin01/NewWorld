// 장소 분류(실존·환상)마다의 이름·핀 그림·색 토큰입니다.

import type { PlaceKind } from '@/shared/api';

/** 분류 선택지의 순서입니다. */
export const PLACE_KINDS: PlaceKind[] = ['real', 'fantasy'];

export const KIND_META = {
  real: {
    label: '실존 유적',
    // 핀 그림은 scripts/generate-assets.mjs(`pnpm run assets`)가 만든 PNG입니다.
    pin: require('~/assets/pins/real.png'),
    // 현장 인증한 곳에 쓰는 체크 달린 핀입니다.
    verifiedPin: require('~/assets/pins/real-verified.png'),
    // 이름표 바탕·글자 색의 Tamagui 토큰 이름입니다.
    background: 'brandSoft',
    text: 'brandText',
  },
  fantasy: {
    label: '환상 세계',
    pin: require('~/assets/pins/fantasy.png'),
    verifiedPin: require('~/assets/pins/fantasy-verified.png'),
    background: 'fantasySoft',
    text: 'fantasyText',
  },
  // `as const`는 'brandSoft' 같은 값을 그대로의 글자 타입으로 남기고, `satisfies`는 그 값이 이 모양을 지키는지만 검사합니다.
  // 그래서 KindBadge에서 색 이름을 Tamagui 토큰으로 그대로 넘길 수 있습니다(타입 단언 없이).
} as const satisfies Record<
  PlaceKind,
  { label: string; pin: number; verifiedPin: number; background: string; text: string }
>;
