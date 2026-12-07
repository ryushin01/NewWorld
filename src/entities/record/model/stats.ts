// 한 해의 기록을 숫자로 모으는 통계 계산(통계 화면이 씀)입니다.

import dayjs from 'dayjs';
import type { TripRecord } from '@/shared/api';

export type RankItem = { label: string; count: number };

export type RecordStats = {
  total: number;
  real: number;
  fantasy: number;
  photos: number;
  // 1월부터 12월까지의 기록 수
  monthly: number[];
  places: RankItem[];
  members: RankItem[];
  averageRating: number | null;
  averageCost: number | null;
};

/** 같은 글자가 몇 번 나왔는지 세어 많은 순으로 5개를 돌려줍니다. */
const rank = (values: string[]): RankItem[] => {
  // 글자별로 등장 횟수를 모읍니다.
  const counts = new Map<string, number>();
  for (const value of values) {
    const label = value.trim();
    // 없으면 0에서 시작해 1씩 더합니다.
    if (label) counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  return (
    [...counts.entries()]
      .map(([label, count]) => ({ label, count }))
      // 개수가 같으면(`||` 왼쪽이 0) 가나다순으로 정렬해 결과가 늘 같게 합니다.
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
      .slice(0, 5)
  );
};

// 값이 없으면 0으로 나누지 않도록 null을 돌려줍니다.
const average = (values: number[]) =>
  values.length === 0 ? null : values.reduce((sum, value) => sum + value, 0) / values.length;

/** null을 걸러 내는 타입 가드. filter(present) 뒤에는 배열 타입에서 null이 빠집니다. */
const present = <T>(value: T | null): value is T => value !== null;

/** 기록이 있는 연도를 최근 순으로 돌려줍니다. 올해는 기록이 없어도 늘 들어갑니다. */
export const recordYears = (records: TripRecord[], now = new Date()) =>
  [...new Set([now.getFullYear(), ...records.map((r) => dayjs(r.visitedAt).year())])].sort(
    (a, b) => b - a,
  );

export const computeStats = (records: TripRecord[], year: number): RecordStats => {
  // 고른 해의 기록만 모읍니다.
  const inYear = records.filter((record) => dayjs(record.visitedAt).year() === year);
  // 길이 12, 모두 0인 배열을 만듭니다.
  const monthly = Array.from({ length: 12 }, () => 0);
  // dayjs의 month()는 0(1월)부터 11(12월)입니다.
  for (const record of inYear) monthly[dayjs(record.visitedAt).month()] += 1;
  // 실존 기록만 따로 모아 개수와 평균 경비에 씁니다.
  const real = inYear.filter((record) => record.placeKind === 'real');
  return {
    total: inYear.length,
    real: real.length,
    // 실존이 아닌 기록은 모두 환상입니다.
    fantasy: inYear.length - real.length,
    // 기록마다의 사진 수를 모두 더합니다.
    photos: inYear.reduce((sum, record) => sum + record.photos.length, 0),
    monthly,
    places: rank(inYear.map((record) => record.placeName)),
    members: rank(inYear.flatMap((record) => record.members)),
    // 평점을 적지 않은(null) 기록은 빼고 평균을 냅니다.
    averageRating: average(inYear.map((record) => record.rating).filter(present)),
    // 평균 경비는 통화가 섞이면 의미가 없어 원화(KRW)로 적은 실존 여행만 봅니다.
    averageCost: average(
      real
        .filter((record) => record.currency === 'KRW')
        .map((record) => record.cost)
        .filter(present),
    ),
  };
};
