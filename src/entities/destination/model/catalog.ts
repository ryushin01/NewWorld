// 실존 유적과 환상 세계 여행지를 한 목록으로 합치고, 찾기·검색 함수를 둡니다.

import { LORE_LABELS } from './myth';
import type { PlaceKind } from '@/shared/api';
import { matchesSearch } from '@/shared/lib';
import { FANTASY_DESTINATIONS } from './catalog-fantasy';
import { REAL_DESTINATIONS } from './catalog-real';
import { DESTINATION_IMAGES } from './images';
import type { Destination } from './types';

/** 두 카탈로그를 합치고 id로 사진·저작자 정보를 붙입니다. 앱을 열 때 한 번만 만들어집니다. */
export const DESTINATIONS: Destination[] = [...REAL_DESTINATIONS, ...FANTASY_DESTINATIONS].map(
  (item) => ({ ...item, ...DESTINATION_IMAGES[item.id] }),
);

/** id로 바로 찾을 수 있게 Map을 만들어 둡니다. 배열을 매번 find하는 것보다 빠릅니다. */
const byId = new Map(DESTINATIONS.map((item) => [item.id, item]));

export const findDestination = (id: string) => byId.get(id);

/** 한 세계의 묶음(대륙·전승권) 이름을 처음 나온 순서대로, 겹치지 않게 모읍니다. */
const groupsOf = (realm: PlaceKind) => [
  ...new Set(DESTINATIONS.filter((item) => item.realm === realm).map((item) => item.group)),
];

export const REAL_GROUPS = groupsOf('real');
export const FANTASY_GROUPS = groupsOf('fantasy');

/**
 * 이름, 원어, 지역, 한 줄 소개, 분류에서 찾습니다.
 * 이름과 지역은 초성(ㅍㄹㅁㄷ → 피라미드)과 치는 중인 마지막 글자(아발로 → 아발론)로도 찾습니다.
 * 긴 소개 문장에는 초성을 맞추지 않습니다(띄어쓰기를 넘어 엉뚱한 글자들이 맞기 쉬움).
 */
export const searchDestinations = (keyword: string, realm?: PlaceKind) => {
  const term = keyword.trim().toLowerCase();
  return DESTINATIONS.filter(
    (item) =>
      // 세계를 고르지 않았으면 모두, 골랐으면 그 세계만 남깁니다.
      (!realm || item.realm === realm) &&
      (!term ||
        // some은 하나라도 조건을 만족하면 true입니다.
        [item.name, item.location].some((value) => matchesSearch(value, term)) ||
        [item.originalName, item.tagline, LORE_LABELS[item.lore]].some((value) =>
          value.toLowerCase().includes(term),
        )),
  );
};
