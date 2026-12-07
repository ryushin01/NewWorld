// 여행지 엔티티의 공개 입구입니다. 카탈로그·뱃지·코스·연대표 같은 정적 데이터와 카드 UI를 내보냅니다.

export {
  BADGE_CATALOG,
  BADGE_RARITIES,
  BADGE_RARITY_ORDER,
  REGION_BADGES,
  type BadgeDefinition,
  type BadgeIcon,
  type BadgeRarity,
} from './model/badge-catalog';
export { COURSES, findCourse } from './model/courses';
export { pickDaily } from './model/daily';
export { linksOf } from './model/links';
export { LORE_LABELS, LORES_BY_REALM, MYTH_SPACES, type Lore } from './model/myth';
export { READING_LINKS } from './model/reading';
export { TIMELINE_YEARS } from './model/timeline';
export {
  DESTINATIONS,
  FANTASY_GROUPS,
  findDestination,
  REAL_GROUPS,
  searchDestinations,
} from './model/catalog';
export type { Destination } from './model/types';
export { DestinationCard } from './ui/destination-card';
export { Postcard } from './ui/postcard';
export { Stamp } from './ui/stamp';
export { TodayCard } from './ui/today-card';
