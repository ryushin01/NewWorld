// OpenStreetMap 기반 Photon 응답을 앱에서 쓰는 형태로 바꿉니다. Deno(Edge Function)와 Jest(테스트) 양쪽에서 실행되므로
// 둘 다 가진 기본 문법만 씁니다.

export type SearchResult = {
  id: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
};

/** Photon이 돌려주는 GeoJSON 한 건. 칸이 빠질 수 있어 모두 선택 칸입니다. */
export type PhotonFeature = {
  properties?: {
    osm_type?: string;
    osm_id?: number;
    name?: string;
    street?: string;
    city?: string;
    county?: string;
    state?: string;
    country?: string;
  };
  // GeoJSON 좌표는 [경도, 위도] 순서입니다.
  geometry?: { coordinates?: [number, number] };
};

/** 이름과 겹치지 않는 지역 단위를 작은 것부터 잇습니다. Set으로 같은 이름(예: 도시와 주가 같음)을 한 번만 씁니다. */
const toAddress = (properties: NonNullable<PhotonFeature['properties']>) => {
  const { name, street, city, county, state, country } = properties;
  return [...new Set([street, city, county, state, country])]
    .filter((part) => part && part !== name)
    .join(', ');
};

/** 좌표나 이름이 없는 결과와 같은 이름·좌표의 중복을 뺍니다. */
export const normalizeResults = (features: PhotonFeature[]): SearchResult[] => {
  const seen = new Set<string>();
  // flatMap에서 빈 배열을 돌려주면 그 항목이 빠지고, [값]을 돌려주면 들어갑니다(filter와 map을 한 번에).
  return features.flatMap((feature) => {
    const properties = feature.properties ?? {};
    const [longitude, latitude] = feature.geometry?.coordinates ?? [];
    const name = properties.name || properties.city || properties.state || '';
    if (!name || typeof latitude !== 'number' || typeof longitude !== 'number') return [];
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return [];
    const key = `${name}|${latitude}|${longitude}`;
    if (seen.has(key)) return [];
    seen.add(key);
    return [
      {
        // OSM 종류(N·W·R)와 번호가 있으면 그것으로, 없으면 이름·좌표로 고유 id를 만듭니다.
        id: `osm:${properties.osm_type ?? ''}${properties.osm_id ?? key}`,
        name,
        address: toAddress(properties),
        latitude,
        longitude,
      },
    ];
  });
};

/** 좌표 → 주소 결과 중 가장 가까운 첫 번째로 "이름, 주소" 글을 만듭니다. */
export const pickReverseAddress = (features: PhotonFeature[]): string => {
  const properties = features[0]?.properties;
  if (!properties) return '';
  const address = toAddress(properties);
  return properties.name && address ? `${properties.name}, ${address}` : properties.name || address;
};

/** 위도는 ±90, 경도는 ±180 안이어야 합니다. */
export const isValidCoordinate = (latitude: unknown, longitude: unknown) =>
  typeof latitude === 'number' &&
  typeof longitude === 'number' &&
  Math.abs(latitude) <= 90 &&
  Math.abs(longitude) <= 180;
