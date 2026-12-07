// 기념 뱃지 획득 계산입니다. 뱃지의 이름·설명·색은 entities/destination의 BADGE_CATALOG(어드민·DB 시드와 같은 원천)에서 오고,
// "인증 목록을 보고 몇 개를 채웠는지"만 여기서 셉니다.

import {
  BADGE_CATALOG,
  COURSES,
  DESTINATIONS,
  MYTH_SPACES,
  REGION_BADGES,
  type BadgeDefinition,
  type Destination,
} from '@/entities/destination';
import type { CheckIn } from '@/shared/api';

export type { BadgeIcon, BadgeRarity } from '@/entities/destination';

export type Badge = BadgeDefinition & {
  // 인증 스탬프로 얼마나 채웠는지와 목표. 목표에 닿은 순간의 인증 날짜가 획득일입니다.
  progress: (stamped: StampedDestination[]) => {
    current: number;
    target: number;
    earnedAt: string | null;
  };
};

export type StampedDestination = { destination: Destination; checkedAt: string };

export type BadgeStatus = {
  badge: Badge;
  current: number;
  target: number;
  earned: boolean;
  earnedAt: string | null;
};

/** 조건에 맞는 인증을 날짜순으로 세고, target번째가 찍힌 날을 획득일로 봅니다. */
const countUntil = (
  stamped: StampedDestination[],
  target: number,
  match: (item: StampedDestination) => boolean,
) => {
  const hits = stamped.filter(match);
  return {
    // 목표보다 많이 채워도 진행도는 목표에서 멈춥니다(7/5가 아니라 5/5).
    current: Math.min(hits.length, target),
    target,
    // 배열은 0부터 세므로 target번째는 [target - 1]입니다.
    earnedAt: hits.length >= target ? hits[target - 1].checkedAt : null,
  };
};

const CONTINENTS = ['아프리카', '아메리카', '아시아', '유럽', '오세아니아'];

/** 아래 작은 함수들은 "이 인증이 조건에 맞는가"를 묻는 술어(predicate)입니다. countUntil에 넘겨 씁니다. */
const isMyth = (item: StampedDestination) => item.destination.lore === 'myth';
const isFantasy = (item: StampedDestination) => item.destination.realm === 'fantasy';
/** 함수를 돌려주는 함수(고차 함수)입니다. inSpace('paradise')가 낙원인지 묻는 함수가 됩니다. */
const inSpace = (space: keyof typeof MYTH_SPACES) => (item: StampedDestination) =>
  MYTH_SPACES[space].includes(item.destination.id);
/** 모든 인증을 셉니다(스탬프 개수 뱃지). */
const always = () => true;
const inRealm = (realm: 'real' | 'fantasy') => (item: StampedDestination) =>
  item.destination.realm === realm;
const realmTotal = (realm: 'real' | 'fantasy') =>
  DESTINATIONS.filter((item) => item.realm === realm).length;

type Progress = Badge['progress'];

/** 다섯 대륙을 모두 처음 채운 날이 획득일입니다. 날짜순으로 돌며 새 대륙을 만날 때만 셉니다. */
const fiveContinents: Progress = (stamped) => {
  const seen: string[] = [];
  let earnedAt: string | null = null;
  for (const item of stamped) {
    const group = item.destination.group;
    if (item.destination.realm !== 'real' || !CONTINENTS.includes(group) || seen.includes(group))
      continue;
    seen.push(group);
    if (seen.length === CONTINENTS.length) earnedAt = item.checkedAt;
  }
  return { current: seen.length, target: CONTINENTS.length, earnedAt };
};

/** 코스마다 마지막 여행지를 인증한 날. 아직 다 돌지 못한 코스가 있으면 null입니다. */
const courseCompletedAt = (stamped: StampedDestination[], stops: string[]) =>
  countUntil(stamped, stops.length, (item) => stops.includes(item.destination.id)).earnedAt;

const allCourses: Progress = (stamped) => {
  const done = COURSES.map((course) => courseCompletedAt(stamped, course.stops));
  // null을 빼고 날짜 글자를 정렬합니다. ISO 날짜는 글자 순서가 곧 시간 순서입니다.
  const finished = done.filter((date): date is string => date !== null).sort();
  return {
    current: finished.length,
    target: COURSES.length,
    // 모두 끝났다면 가장 늦게 끝난 코스의 날이 획득일입니다. at(-1)은 마지막 원소입니다.
    earnedAt: finished.length === COURSES.length ? (finished.at(-1) ?? null) : null,
  };
};

/** 뱃지 id → 획득 계산. 코스 완주 뱃지(course-…)와 묶음 뱃지는 목록에서 만들어 펼쳐 넣습니다. */
const PROGRESS: Record<string, Progress> = {
  'first-step': (stamped) => countUntil(stamped, 1, always),
  'collector-5': (stamped) => countUntil(stamped, 5, always),
  'collector-10': (stamped) => countUntil(stamped, 10, always),
  'collector-25': (stamped) => countUntil(stamped, 25, always),
  'legend-walker': (stamped) => countUntil(stamped, 1, isFantasy),
  'legend-keeper': (stamped) => countUntil(stamped, 5, isFantasy),
  'five-continents': fiveContinents,
  'myth-gate': (stamped) => countUntil(stamped, 1, isMyth),
  'myth-paradise': (stamped) => countUntil(stamped, 3, inSpace('paradise')),
  'myth-afterlife': (stamped) => countUntil(stamped, 3, inSpace('afterlife')),
  'myth-divine': (stamped) => countUntil(stamped, 3, inSpace('divine')),
  'myth-odyssey': (stamped) => countUntil(stamped, 10, isMyth),
  'collector-40': (stamped) => countUntil(stamped, 40, always),
  'courses-all': allCourses,
  'real-all': (stamped) => countUntil(stamped, realmTotal('real'), inRealm('real')),
  'fantasy-all': (stamped) => countUntil(stamped, realmTotal('fantasy'), inRealm('fantasy')),
  'new-world': (stamped) => countUntil(stamped, DESTINATIONS.length, always),
  // Object.fromEntries는 [열쇠, 값] 배열을 객체로 바꿉니다.
  ...Object.fromEntries(
    REGION_BADGES.map((badge): [string, Progress] => [
      badge.id,
      (stamped) =>
        countUntil(
          stamped,
          badge.count,
          (item) => item.destination.realm === badge.tone && item.destination.group === badge.group,
        ),
    ]),
  ),
  ...Object.fromEntries(
    COURSES.map((course): [string, Progress] => [
      `course-${course.id}`,
      (stamped) =>
        countUntil(stamped, course.stops.length, (item) =>
          course.stops.includes(item.destination.id),
        ),
    ]),
  ),
};

/** 카탈로그의 뱃지마다 계산을 붙입니다. 계산이 빠진 뱃지가 있으면 앱을 켤 때 바로 알 수 있게 오류를 던집니다. */
export const BADGES: Badge[] = BADGE_CATALOG.map((definition) => {
  const progress = PROGRESS[definition.id];
  if (!progress) throw new Error(`뱃지 ${definition.id}의 획득 계산이 없습니다.`);
  return { ...definition, progress };
});

/** 여행지를 id로 바로 찾는 표. 테스트가 이 모듈의 DESTINATIONS를 가짜 목록으로 바꿔 쓰므로 여기서 직접 만듭니다. */
const byId = new Map(DESTINATIONS.map((item) => [item.id, item]));

/** 인증을 날짜순으로 정렬하고 여행지 정보를 붙입니다. 카탈로그에서 빠진 여행지의 인증은 뺍니다. */
const toStamped = (checkins: CheckIn[]): StampedDestination[] =>
  checkins
    // toSorted(ES2023)는 원래 배열을 바꾸지 않고 정렬한 새 배열을 돌려줍니다. 받은 목록(쿼리 캐시)을 건드리지 않습니다.
    .toSorted((a, b) => a.checkedAt.localeCompare(b.checkedAt))
    .flatMap((checkin) => {
      const destination = byId.get(checkin.catalogId);
      return destination ? [{ destination, checkedAt: checkin.checkedAt }] : [];
    });

/** 모든 뱃지의 지금 상태. badges를 넘기면 테스트가 일부 뱃지만 볼 수 있습니다. */
export const evaluateBadges = (checkins: CheckIn[], badges = BADGES): BadgeStatus[] => {
  const stamped = toStamped(checkins);
  return badges.map((badge) => {
    const { current, target, earnedAt } = badge.progress(stamped);
    return { badge, current, target, earned: earnedAt !== null, earnedAt };
  });
};

/** 인증 전후를 비교해 이번에 새로 받은 뱃지만 돌려줍니다. */
export const newlyEarned = (before: CheckIn[], after: CheckIn[]) => {
  const had = new Set(
    evaluateBadges(before)
      .filter((item) => item.earned)
      .map((item) => item.badge.id),
  );
  return evaluateBadges(after).filter((item) => item.earned && !had.has(item.badge.id));
};
