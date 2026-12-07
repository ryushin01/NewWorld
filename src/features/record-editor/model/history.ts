import type { PlaceKind, TripRecord } from '@/shared/api';

/** 지난 기록의 동행을 많이 함께한 사람부터 돌려줍니다. 동행 입력의 추천 값으로 씁니다. */
export const collectMembers = (records: TripRecord[], kind: PlaceKind) => {
  // 이름 → 함께한 기록 수. 같은 분류(실존·환상)의 기록만 셉니다.
  const counts = new Map<string, number>();
  for (const record of records) {
    if (record.placeKind !== kind) continue;
    for (const member of record.members) counts.set(member, (counts.get(member) ?? 0) + 1);
  }
  // 횟수가 많은 순으로 정렬한 뒤 이름만 남깁니다.
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([member]) => member);
};
