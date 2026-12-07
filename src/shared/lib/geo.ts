// 두 좌표 사이 거리 계산과 거리 표시. 현장 인증(반경 안인지)과 "가까운 곳" 목록이 씁니다.

/** 지구 평균 반지름(km). 지구를 공으로 보고 계산합니다. */
const EARTH_RADIUS_KM = 6371;
/** 삼각함수(Math.sin 등)는 도(°)가 아니라 라디안을 받으므로 바꿔 줍니다. */
const toRadians = (degrees: number) => (degrees * Math.PI) / 180;

/** 위도·경도만 있으면 되는 모양. Place, Destination 모두 이 모양을 가지고 있어 그대로 넘길 수 있습니다. */
type Coordinate = { latitude: number; longitude: number };

/** 하버사인(haversine) 공식입니다. 지도 위 직선이 아니라 둥근 지구 표면을 따라간 거리를 줍니다. */
export const distanceKm = (from: Coordinate, to: Coordinate) => {
  // 두 지점의 위도 차이, 경도 차이를 라디안으로 구합니다.
  const latitude = toRadians(to.latitude - from.latitude);
  const longitude = toRadians(to.longitude - from.longitude);
  // 공식의 가운데 값. `**`는 거듭제곱 연산자입니다(`x ** 2`는 x의 제곱).
  const a =
    Math.sin(latitude / 2) ** 2 +
    Math.cos(toRadians(from.latitude)) *
      Math.cos(toRadians(to.latitude)) *
      Math.sin(longitude / 2) ** 2;
  // Math.min(1, …)은 부동소수 오차로 1을 살짝 넘어 asin이 NaN을 내는 것을 막습니다.
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(a)));
};

/** 10km 아래는 소수 한 자리(3.2km), 그 위는 반올림하고 쉼표(1,204km)로 보여 줍니다. */
export const formatDistance = (km: number) =>
  km < 10 ? `${km.toFixed(1)}km` : `${Math.round(km).toLocaleString('ko-KR')}km`;
