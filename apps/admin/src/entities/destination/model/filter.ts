import { LORE_LABELS, type Destination, type Lore, type Realm } from '@admin/shared/api';

/** 여행지 목록의 검색어와 거르기 값. 'all'은 거르지 않는다는 뜻입니다. */
export type DestinationFilter = {
  keyword: string;
  realm: Realm | 'all';
  lore: Lore | 'all';
  visibility: 'all' | 'visible' | 'hidden';
};

export const EMPTY_FILTER: DestinationFilter = {
  keyword: '',
  realm: 'all',
  lore: 'all',
  visibility: 'all',
};

/** 이름·원어·지역·묶음·소개·분류에서 찾고(대소문자 무시), 세계·분류·공개 여부로 거릅니다. */
export function filterDestinations(list: Destination[], filter: DestinationFilter) {
  // 검색어는 앞뒤 공백을 지우고 소문자로 맞춰 대소문자 구분 없이 비교합니다.
  const term = filter.keyword.trim().toLowerCase();
  return list.filter((item) => {
    // 'all'이면 그 조건으로는 거르지 않습니다.
    if (filter.realm !== 'all' && item.realm !== filter.realm) return false;
    if (filter.lore !== 'all' && item.lore !== filter.lore) return false;
    // 공개만 볼 때는 숨긴 것을, 숨김만 볼 때는 공개된 것을 뺍니다.
    if (filter.visibility === 'visible' && item.hidden) return false;
    if (filter.visibility === 'hidden' && !item.hidden) return false;
    // 검색어가 없으면 위 조건만 통과하면 됩니다.
    if (!term) return true;
    // 아래 값 중 하나라도 검색어를 포함하면 남깁니다(분류는 화면에 보이는 한국어 이름으로 찾습니다).
    return [
      item.id,
      item.name,
      item.originalName,
      item.location,
      item.group,
      item.tagline,
      LORE_LABELS[item.lore],
    ].some((value) => value.toLowerCase().includes(term));
  });
}
