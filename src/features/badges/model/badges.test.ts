import type { CheckIn } from '@/shared/api';
import { evaluateBadges, newlyEarned } from './badges';

jest.mock('@/entities/destination', () => {
  const spaces: Record<string, string[]> = {
    paradise: ['eden', 'elysion'],
    afterlife: ['hades', 'yomi', 'xibalba'],
    divine: [],
  };
  const make = (
    id: string,
    realm: string,
    group: string,
    lore = realm === 'real' ? 'fact' : 'myth',
  ) => ({
    id,
    realm,
    group,
    lore,
  });
  return {
    DESTINATIONS: [
      make('giza', 'real', '아프리카'),
      make('machu', 'real', '아메리카'),
      make('angkor', 'real', '아시아'),
      make('colosseum', 'real', '유럽'),
      make('rapa', 'real', '오세아니아'),
      make('stonehenge', 'real', '유럽'),
      make('avalon', 'fantasy', '켈트·아더왕', 'legend'),
      make('camelot', 'fantasy', '켈트·아더왕', 'legend'),
      make('eden', 'fantasy', '중동·이집트'),
      make('elysion', 'fantasy', '그리스·로마'),
      make('hades', 'fantasy', '그리스·로마'),
      make('yomi', 'fantasy', '동양'),
      make('xibalba', 'fantasy', '신대륙 전설'),
    ],
    COURSES: [{ id: 'arthur', title: '아더왕의 길', stops: ['stonehenge', 'camelot', 'avalon'] }],
    MYTH_SPACES: spaces,
    REGION_BADGES: jest.requireActual<typeof import('@/entities/destination/model/badge-catalog')>(
      '@/entities/destination/model/badge-catalog',
    ).REGION_BADGES,
    // 뱃지 이름·설명은 실제 카탈로그를 쓰고, 코스 뱃지는 위의 아더왕 코스 하나만 남깁니다.
    BADGE_CATALOG: jest
      .requireActual<typeof import('@/entities/destination/model/badge-catalog')>(
        '@/entities/destination/model/badge-catalog',
      )
      .BADGE_CATALOG.filter(
        (badge) => !badge.id.startsWith('course-') || badge.id === 'course-arthur',
      ),
  };
});

let n = 0;
const checkin = (catalogId: string, day: number): CheckIn => ({
  id: `c${(n += 1)}`,
  catalogId,
  checkedAt: `2026-11-${String(day).padStart(2, '0')}T09:00:00.000Z`,
  latitude: 0,
  longitude: 0,
  distanceKm: 0.5,
  method: 'gps',
});

const status = (checkins: CheckIn[], id: string) =>
  evaluateBadges(checkins).find((item) => item.badge.id === id);

it('첫 인증에 첫 발자국을, 환상 세계 연고지 인증에 전설을 걷다를 줍니다', () => {
  const list = [checkin('avalon', 3)];
  expect(status(list, 'first-step')).toMatchObject({ earned: true, earnedAt: list[0].checkedAt });
  expect(status(list, 'legend-walker')?.earned).toBe(true);
  expect(status(list, 'collector-5')).toMatchObject({ earned: false, current: 1, target: 5 });
});

it('목표를 채운 인증의 날짜가 획득일입니다', () => {
  const list = [1, 2, 3, 4, 5].map((day, i) =>
    checkin(['giza', 'machu', 'angkor', 'colosseum', 'rapa'][i], day),
  );
  expect(status(list, 'collector-5')?.earnedAt).toBe(list[4].checkedAt);
  expect(status(list, 'five-continents')).toMatchObject({ earned: true, current: 5 });
});

it('같은 대륙은 한 번만 셉니다', () => {
  const list = [checkin('colosseum', 1), checkin('stonehenge', 2)];
  expect(status(list, 'five-continents')).toMatchObject({ current: 1, earned: false });
});

it('코스의 모든 장소를 인증하면 완주 뱃지를 줍니다', () => {
  const list = [checkin('stonehenge', 1), checkin('camelot', 2), checkin('avalon', 3)];
  expect(status(list, 'course-arthur')).toMatchObject({ earned: true, current: 3, target: 3 });
});

it('이번 인증으로 새로 받은 뱃지만 골라냅니다', () => {
  const before = [checkin('stonehenge', 1), checkin('camelot', 2)];
  const after = [...before, checkin('avalon', 3)];
  expect(
    newlyEarned(before, after)
      .map((item) => item.badge.id)
      .sort(),
  ).toEqual(['course-arthur', 'courses-all']);
});

it('신화 속 공간 인증으로 신화의 문과 갈래별 뱃지를 줍니다', () => {
  const list = [
    checkin('camelot', 1),
    checkin('hades', 2),
    checkin('yomi', 3),
    checkin('xibalba', 4),
  ];
  expect(status(list, 'myth-gate')).toMatchObject({ earned: true, earnedAt: list[1].checkedAt });
  expect(status(list, 'myth-afterlife')).toMatchObject({
    earned: true,
    earnedAt: list[3].checkedAt,
  });
  expect(status(list, 'myth-paradise')).toMatchObject({ earned: false, current: 0, target: 3 });
  expect(status(list, 'myth-odyssey')).toMatchObject({ earned: false, current: 3, target: 10 });
});

it('대륙·문화권 묶음 뱃지는 그 묶음의 여행지만 셉니다', () => {
  const list = [checkin('colosseum', 1), checkin('stonehenge', 2), checkin('avalon', 3)];
  expect(status(list, 'region-europe')).toMatchObject({ earned: false, current: 2, target: 5 });
  expect(status(list, 'realm-celt')).toMatchObject({ earned: false, current: 1, target: 4 });
  expect(status(list, 'realm-greek')).toMatchObject({ current: 0 });
});

it('모든 여행지·세계·코스를 채우면 신세계와 전설 등급 뱃지를 마지막 인증 날에 줍니다', () => {
  const ids = [
    'giza',
    'machu',
    'angkor',
    'colosseum',
    'rapa',
    'stonehenge',
    'avalon',
    'camelot',
    'eden',
    'elysion',
    'hades',
    'yomi',
    'xibalba',
  ];
  const list = ids.map((id, i) => checkin(id, i + 1));
  expect(status(list.slice(0, -1), 'new-world')).toMatchObject({ earned: false, current: 12 });
  expect(status(list, 'new-world')).toMatchObject({ earned: true, earnedAt: list[12].checkedAt });
  expect(status(list, 'real-all')).toMatchObject({ earned: true, earnedAt: list[5].checkedAt });
  expect(status(list, 'fantasy-all')).toMatchObject({ earned: true, target: 7 });
  expect(status(list, 'courses-all')).toMatchObject({
    earned: true,
    current: 1,
    earnedAt: list[7].checkedAt,
  });
});
