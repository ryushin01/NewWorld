// 지도 핀 묶기(클러스터링). 핀이 많으면 겹치므로 가까운 핀을 숫자가 쓰인 원 하나로 묶습니다.

// Supercluster는 위치 색인을 미리 만들어 두고, 보이는 영역과 확대 단계마다 묶음을 빠르게 구합니다.
import Supercluster from 'supercluster';
import type { Region } from 'react-native-maps';
import type { Place } from '@/shared/api';

/** 지도에 그릴 것은 장소 핀 하나이거나 여러 핀의 묶음입니다. type 값으로 둘을 구분합니다(판별 유니언). */
export type MapItem =
  | { type: 'place'; place: Place }
  | {
      type: 'cluster';
      id: number;
      count: number;
      latitude: number;
      longitude: number;
      expansionZoom: number;
    };

/** 지도가 보여 주는 경도 폭으로 확대 단계(0~20)를 어림합니다. 폭이 절반이 될 때마다 한 단계씩 커집니다. */
export const regionToZoom = (region: Pick<Region, 'longitudeDelta'>) =>
  Math.round(Math.log2(360 / region.longitudeDelta));

/** 장소가 바뀔 때만 다시 만듭니다(부르는 쪽의 useMemo). radius는 묶을 거리(px), maxZoom 위로는 묶지 않습니다. */
export const createPlaceIndex = (places: Place[]) => {
  const index = new Supercluster<{ place: Place }>({ radius: 48, maxZoom: 16 });
  // Supercluster는 GeoJSON 점 모양을 받습니다. 좌표 순서가 [경도, 위도]인 것에 주의합니다.
  index.load(
    places.map((place) => ({
      type: 'Feature',
      properties: { place },
      geometry: { type: 'Point', coordinates: [place.longitude, place.latitude] },
    })),
  );
  return index;
};

/** 보이는 영역과 확대 단계에 맞는 핀·묶음 목록을 구합니다. */
export const getMapItems = (index: Supercluster<{ place: Place }>, region: Region): MapItem[] => {
  // 지도 가운데와 폭으로 보이는 영역의 동서남북 경계를 구합니다.
  const west = region.longitude - region.longitudeDelta / 2;
  const east = region.longitude + region.longitudeDelta / 2;
  const south = region.latitude - region.latitudeDelta / 2;
  const north = region.latitude + region.latitudeDelta / 2;
  return index.getClusters([west, south, east, north], regionToZoom(region)).map((feature) => {
    const properties = feature.properties;
    // 묶음이면 묶음 정보(개수, 눌렀을 때 펼쳐지는 확대 단계)를 만듭니다.
    if ('cluster' in properties && properties.cluster) {
      // 묶음의 중심 좌표입니다(경도, 위도 순).
      const [longitude, latitude] = feature.geometry.coordinates;
      const id = properties.cluster_id;
      return {
        type: 'cluster',
        id,
        count: properties.point_count,
        latitude,
        longitude,
        // 이 묶음이 풀리기 시작하는 확대 단계입니다.
        expansionZoom: index.getClusterExpansionZoom(id),
      };
    }
    // 묶이지 않은 점은 우리가 넣은 properties({ place })를 그대로 가지고 있습니다.
    return { type: 'place', place: (properties as { place: Place }).place };
  });
};
