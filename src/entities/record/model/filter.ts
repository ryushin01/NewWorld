import type { TripRecord } from '@/shared/api';

/** 대소문자를 가리지 않고 기록의 글자 칸 전체(제목, 장소, 메모, 동행 …)에서 찾습니다. */
export const matchesRecord = (record: TripRecord, keyword: string) => {
  const term = keyword.trim().toLowerCase();
  if (!term) return true;
  return [
    record.title,
    record.placeName,
    record.memo,
    record.weather,
    record.transport,
    record.lodging,
    record.highlights,
    record.gateway,
    record.encounters,
    record.souvenir,
    // 동행은 배열이라 펼쳐서 다른 칸과 같은 목록에 넣습니다.
    ...record.members,
  ].some((value) => value.toLowerCase().includes(term));
};
