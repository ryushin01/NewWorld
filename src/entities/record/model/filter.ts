import type { TripRecord } from '@/shared/api';

/** 대소문자를 가리지 않고 기록의 글자 칸 전체(제목, 장소, 메모, 동행 …)에서 찾습니다. */
export const matchesRecord = (record: TripRecord, keyword: string) => {
  // 앞뒤 공백을 없애고 소문자로 바꿔 대소문자 구분 없이 비교합니다.
  const term = keyword.trim().toLowerCase();
  // 검색어가 비면 모든 기록이 맞는 것으로 봅니다.
  if (!term) return true;
  // 아래 칸 중 하나라도 검색어를 포함하면 맞는 기록입니다.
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
