// 카탈로그 여행지와 내 장소(DB의 places 행)를 이어 주는 순수 함수입니다.

import type { Destination } from '@/entities/destination';
import type { Place, PlaceInput } from '@/shared/api';

/** 카탈로그 여행지로 장소 저장 입력을 만듭니다. 지역 묶음(group)을 태그로 넣습니다. */
export const toCatalogPlaceInput = (destination: Destination, wishlisted: boolean): PlaceInput => ({
  name: destination.name,
  kind: destination.realm,
  address: destination.location,
  latitude: destination.latitude,
  longitude: destination.longitude,
  memo: '',
  tags: [destination.group],
  catalogId: destination.id,
  wishlisted,
});

/**
 * 아직 저장하지 않은 여행지를 장소 모양으로 보여 줄 때 씁니다. id 앞의 'catalog:'로 저장 전 행임을 구분합니다.
 * 지도 목록과 "가고 싶어요" 즉시 반영이 같은 모양을 쓰도록 한곳에 모았습니다.
 */
export const toCatalogPlace = (destination: Destination, wishlisted: boolean): Place => ({
  ...toCatalogPlaceInput(destination, wishlisted),
  id: `catalog:${destination.id}`,
  recordCount: 0,
  lastVisitedAt: null,
  createdAt: '',
});

/** catalogId가 있는 장소만 [catalogId, 장소] 쌍으로 모아 Map을 만듭니다. */
export const savedByCatalogId = (places: Place[]) =>
  new Map(places.flatMap((place) => (place.catalogId ? [[place.catalogId, place]] : [])));

/** 지도에는 수록된 여행지 전부와 직접 추가한 장소를 함께 보여 줍니다. 저장한 여행지는 저장된 행(기록 수 등)을 씁니다. */
export const mergeCatalogPlaces = (destinations: Destination[], places: Place[]): Place[] => {
  const saved = savedByCatalogId(places);
  return [
    ...destinations.map(
      (destination) => saved.get(destination.id) ?? toCatalogPlace(destination, false),
    ),
    ...places.filter((place) => !place.catalogId),
  ];
};
