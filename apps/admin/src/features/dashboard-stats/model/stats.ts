// 대시보드 숫자 계산. 화면과 떼어 둔 순수 함수라 now를 넣어 테스트합니다.

import type { AdminUser, Destination, Report, Stamp } from '@admin/shared/api';
import { dayKey } from '@admin/shared/lib';

// 하루의 밀리초. 날짜 계산에 씁니다.
const DAY = 24 * 60 * 60 * 1000;

export type DailyCount = { day: string; count: number };

/** 오늘을 포함한 최근 days일의 날짜별 개수(서울 기준). 비어 있는 날은 0입니다. */
export function dailyCounts(dates: string[], days: number, now: Date): DailyCount[] {
  const counts = new Map<string, number>();
  for (const iso of dates) {
    // 같은 날짜(서울 기준)끼리 개수를 셉니다.
    const key = dayKey(new Date(iso));
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  // 오래된 날부터 오늘까지 차례로 칸을 만듭니다.
  return Array.from({ length: days }, (_, index) => {
    // 오늘에서 하루씩 거슬러 올라가 날짜 키를 만듭니다.
    const day = dayKey(new Date(now.getTime() - (days - 1 - index) * DAY));
    return { day, count: counts.get(day) ?? 0 };
  });
}

export type RankedDestination = { destination: Destination; count: number };

/** 스탬프가 많은 여행지 순. 같으면 이름순(한국어 정렬)이고, 스탬프가 없는 곳은 뺍니다. */
export function topDestinations(
  stamps: Stamp[],
  destinations: Destination[],
  limit: number,
): RankedDestination[] {
  const counts = new Map<string, number>();
  for (const stamp of stamps)
    counts.set(stamp.destinationId, (counts.get(stamp.destinationId) ?? 0) + 1);
  return (
    destinations
      .flatMap((destination) => {
        const count = counts.get(destination.id) ?? 0;
        // 스탬프가 없으면 빈 배열을 돌려줘 결과에서 뺍니다.
        return count ? [{ destination, count }] : [];
      })
      // b.count - a.count가 0(같음)이면 || 뒤의 이름 비교로 넘어갑니다.
      .sort(
        (a, b) => b.count - a.count || a.destination.name.localeCompare(b.destination.name, 'ko'),
      )
      .slice(0, limit)
  );
}

export type RankedUser = { user: AdminUser; count: number };

/** 스탬프를 많이 모은 회원 순. 같으면 닉네임순이고, 스탬프가 없는 회원은 뺍니다. */
export function topCollectors(stamps: Stamp[], users: AdminUser[], limit: number): RankedUser[] {
  const counts = new Map<string, number>();
  for (const stamp of stamps) counts.set(stamp.userId, (counts.get(stamp.userId) ?? 0) + 1);
  return users
    .flatMap((user) => {
      const count = counts.get(user.id) ?? 0;
      // 스탬프가 없으면 빈 배열을 돌려줘 결과에서 뺍니다.
      return count ? [{ user, count }] : [];
    })
    .sort((a, b) => b.count - a.count || a.user.nickname.localeCompare(b.user.nickname, 'ko'))
    .slice(0, limit);
}

export type Overview = {
  users: number;
  recentSignups: number;
  stamps: number;
  recentStamps: number;
  openReports: number;
  hiddenDestinations: number;
};

/** 요약 숫자: 전체와 최근 days일 안의 가입·스탬프, 처리 대기 신고, 숨긴 여행지 */
export function overview(
  input: { users: AdminUser[]; stamps: Stamp[]; reports: Report[]; destinations: Destination[] },
  days: number,
  now: Date,
): Overview {
  // 이 시각 이후면 '최근'으로 칩니다.
  const since = now.getTime() - days * DAY;
  const recent = (iso: string) => new Date(iso).getTime() >= since;
  return {
    users: input.users.length,
    recentSignups: input.users.filter((user) => recent(user.createdAt)).length,
    stamps: input.stamps.length,
    recentStamps: input.stamps.filter((stamp) => recent(stamp.checkedAt)).length,
    // 처리 대기(open) 신고만 셉니다.
    openReports: input.reports.filter((report) => report.status === 'open').length,
    hiddenDestinations: input.destinations.filter((item) => item.hidden).length,
  };
}
