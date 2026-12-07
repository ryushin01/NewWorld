// 기념 뱃지의 이름·설명·색·조건 문구. 앱(features/badges)의 획득 계산과 운영 어드민 시드·Supabase 시드
// (catalog_badges)가 이 한 곳에서 가져가 서로 어긋나지 않게 합니다. 획득 계산(progress)은 앱 코드에만 있습니다.

import { COURSES } from './courses';

/** 뱃지 그림 이름. 실제 아이콘은 features/badges의 메달이 고릅니다. */
export type BadgeIcon =
  | 'footprints'
  | 'medal'
  | 'sparkles'
  | 'globe'
  | 'route'
  | 'door'
  | 'paradise'
  | 'afterlife'
  | 'divine'
  | 'compass'
  | 'landmark'
  | 'map'
  | 'star'
  | 'trophy';

/** 희귀도. 위로 갈수록 받기 어렵고 뱃지 수도 적습니다(신화는 하나). */
export type BadgeRarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'mythic';

/**
 * 희귀도의 이름. 메달 색은 테마 토큰(tamagui.config.ts의 badgeCommon… / badgeCommonSoft…)에 있고,
 * 참고색(흰 #FFFFFF·초록 #1EFF00·파랑 #0070DD·보라 #A335EE·주황 #FF8000·진홍 #C41F3B)을 앱 색에 맞춰 눌렀습니다.
 */
export const BADGE_RARITIES: Record<BadgeRarity, { label: string }> = {
  common: { label: '일반' },
  uncommon: { label: '고급' },
  rare: { label: '희귀' },
  epic: { label: '영웅' },
  legendary: { label: '전설' },
  mythic: { label: '신화' },
};

/** 목록에서 귀한 것부터 보여 줄 때의 순서입니다. */
export const BADGE_RARITY_ORDER: BadgeRarity[] = [
  'mythic',
  'legendary',
  'epic',
  'rare',
  'uncommon',
  'common',
];

export type BadgeDefinition = {
  id: string;
  name: string;
  description: string;
  icon: BadgeIcon;
  // 환상 세계 계열 뱃지는 보라색으로 보여 줍니다.
  tone: 'real' | 'fantasy';
  rarity: BadgeRarity;
  // 어드민에 보이는 획득 조건 요약
  rule: string;
};

/** 스탬프 개수 뱃지를 만드는 함수. 비슷한 뱃지를 반복해 적지 않고 함수로 찍어 냅니다. */
const collector = (count: number, name: string, rarity: BadgeRarity): BadgeDefinition => ({
  id: `collector-${count}`,
  name,
  description: `현장 인증 스탬프 ${count}개`,
  icon: 'medal',
  tone: 'real',
  rarity,
  rule: `스탬프 ${count}개`,
});

/** 대륙(실존 유적)이나 문화권(환상 세계) 묶음에서 count곳을 인증하는 뱃지. group·count를 더 가져 획득 계산이 씁니다. */
const region = (
  id: string,
  name: string,
  group: string,
  count: number,
  tone: 'real' | 'fantasy',
  rarity: BadgeRarity,
): BadgeDefinition & { group: string; count: number } => ({
  id,
  group,
  count,
  name,
  description: `${group} ${tone === 'real' ? '유적' : '전승지'} ${count}곳에서 인증했습니다`,
  icon: tone === 'real' ? 'landmark' : 'map',
  tone,
  rarity,
  rule: `${group} ${count}곳`,
});

/** 코스 완주 뱃지의 희귀도. 여행지가 많은 코스일수록 귀합니다. */
const courseRarity = (stops: number): BadgeRarity =>
  stops >= 6 ? 'epic' : stops >= 5 ? 'uncommon' : 'common';

/**
 * 대륙·문화권 묶음 뱃지의 대상. 획득 계산(features/badges)도 이 목록을 씁니다.
 * count는 그 묶음 여행지 수 이하여야 합니다(카탈로그 테스트가 봄).
 */
export const REGION_BADGES = [
  region('region-asia', '아시아 순례', '아시아', 5, 'real', 'common'),
  region('region-europe', '유럽 일주', '유럽', 5, 'real', 'rare'),
  region('region-africa', '아프리카 탐사', '아프리카', 5, 'real', 'rare'),
  region('region-america', '아메리카 탐사', '아메리카', 5, 'real', 'rare'),
  region('realm-greek', '올림포스의 후예', '그리스·로마', 5, 'fantasy', 'rare'),
  region('realm-east', '동방의 선계', '동양', 5, 'fantasy', 'common'),
  region('realm-norse', '북유럽 사가', '북유럽', 3, 'fantasy', 'common'),
  region('realm-celt', '켈트의 안개', '켈트·아더왕', 4, 'fantasy', 'common'),
  region('realm-orient', '사막의 신전', '중동·이집트', 3, 'fantasy', 'common'),
  region('realm-newworld', '신대륙의 황금', '신대륙 전설', 4, 'fantasy', 'rare'),
];

/** 화면에 보이는 순서대로의 전체 뱃지 목록입니다. */
export const BADGE_CATALOG: BadgeDefinition[] = [
  {
    id: 'first-step',
    name: '첫 발자국',
    description: '처음으로 현장 인증 스탬프를 찍었습니다',
    icon: 'footprints',
    tone: 'real',
    rarity: 'common',
    rule: '스탬프 1개',
  },
  collector(5, '스탬프 수집가', 'common'),
  collector(10, '노련한 탐험가', 'uncommon'),
  collector(25, '세계를 걷는 사람', 'rare'),
  collector(40, '끝없는 여정', 'epic'),
  {
    id: 'legend-walker',
    name: '전설을 걷다',
    description: '환상 세계의 현실 연고지에서 처음 인증했습니다',
    icon: 'sparkles',
    tone: 'fantasy',
    rarity: 'common',
    rule: '환상 세계 1곳',
  },
  {
    id: 'legend-keeper',
    name: '전설의 기록자',
    description: '환상 세계 연고지 5곳에서 인증했습니다',
    icon: 'sparkles',
    tone: 'fantasy',
    rarity: 'uncommon',
    rule: '환상 세계 5곳',
  },
  {
    id: 'five-continents',
    name: '다섯 대륙',
    description: '아프리카, 아메리카, 아시아, 유럽, 오세아니아의 유적을 모두 인증했습니다',
    icon: 'globe',
    tone: 'real',
    rarity: 'epic',
    rule: '다섯 대륙의 실존 유적',
  },
  {
    id: 'myth-gate',
    name: '신화의 문',
    description: '신화 속 장소의 현실 연고지에서 처음 인증했습니다',
    icon: 'door',
    tone: 'fantasy',
    rarity: 'common',
    rule: '신화 1곳',
  },
  {
    id: 'myth-paradise',
    name: '낙원을 찾아서',
    description: '에덴, 엘리시온, 무릉도원 같은 낙원 3곳에서 인증했습니다',
    icon: 'paradise',
    tone: 'fantasy',
    rarity: 'uncommon',
    rule: '낙원 3곳',
  },
  {
    id: 'myth-afterlife',
    name: '저승 순례자',
    description: '하데스의 명계, 요미노쿠니, 시발바 같은 저승 3곳에서 인증했습니다',
    icon: 'afterlife',
    tone: 'fantasy',
    rarity: 'uncommon',
    rule: '저승 3곳',
  },
  {
    id: 'myth-divine',
    name: '신들의 거처',
    description: '올림포스, 아스가르드, 수미산 같은 신들의 거처 3곳에서 인증했습니다',
    icon: 'divine',
    tone: 'fantasy',
    rarity: 'uncommon',
    rule: '신들의 거처 3곳',
  },
  {
    id: 'myth-odyssey',
    name: '신화 대모험',
    description: '신화 속 장소 10곳에서 인증했습니다',
    icon: 'compass',
    tone: 'fantasy',
    rarity: 'rare',
    rule: '신화 10곳',
  },
  // 코스마다 완주 뱃지 하나. 화살표 함수의 `(course): BadgeDefinition`은 돌려주는 값의 타입을 적은 것입니다.
  ...COURSES.map((course): BadgeDefinition => ({
    id: `course-${course.id}`,
    name: `${course.title} 완주`,
    description: `${course.title} 코스의 ${course.stops.length}곳을 모두 인증했습니다`,
    icon: 'route',
    tone: 'real',
    rarity: courseRarity(course.stops.length),
    rule: `코스 ${course.stops.length}곳`,
  })),
  ...REGION_BADGES,
  {
    id: 'courses-all',
    name: '모든 길의 끝',
    description: '추천 코스를 모두 완주했습니다',
    icon: 'route',
    tone: 'real',
    rarity: 'legendary',
    rule: `코스 ${COURSES.length}개 완주`,
  },
  {
    id: 'real-all',
    name: '역사의 증인',
    description: '실존 유적을 모두 인증했습니다',
    icon: 'star',
    tone: 'real',
    rarity: 'legendary',
    rule: '실존 유적 전부',
  },
  {
    id: 'fantasy-all',
    name: '전설의 주인',
    description: '환상 세계의 현실 연고지를 모두 인증했습니다',
    icon: 'star',
    tone: 'fantasy',
    rarity: 'legendary',
    rule: '환상 세계 전부',
  },
  {
    id: 'new-world',
    name: '신세계',
    description: '실존 유적과 환상 세계, 모든 여행지를 인증했습니다',
    icon: 'trophy',
    tone: 'fantasy',
    rarity: 'mythic',
    rule: '모든 여행지',
  },
];
