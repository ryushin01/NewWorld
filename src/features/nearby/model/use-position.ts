// "가까운 순" 정렬에 쓰는 현재 위치 훅입니다.

import * as Location from 'expo-location';
import { useEffect, useState } from 'react';

type Position = { latitude: number; longitude: number };

/** 위치를 한 번 읽습니다. 실패하면(GPS 꺼짐 등) null입니다. */
const read = async (): Promise<Position | null> => {
  try {
    const { coords } = await Location.getCurrentPositionAsync({
      // 배터리와 정확도의 중간 수준이라 "가까운 순" 정렬에 충분합니다.
      accuracy: Location.Accuracy.Balanced,
    });
    return { latitude: coords.latitude, longitude: coords.longitude };
    // GPS가 꺼져 있거나 시간이 초과되면 위치 없음(null)으로 처리합니다.
  } catch {
    return null;
  }
};

/** 사용자가 요청할 때만 권한을 묻고 현재 위치를 가져옵니다. */
export const usePosition = () => {
  // 위치는 한 번 읽은 값을 상태로 들고 있습니다. 계속 따라가지 않습니다.
  const [position, setPosition] = useState<Position | null>(null);
  // 허용하고 위치를 받으면 true를 돌려줘, 부른 쪽이 정렬을 바꿀지 정합니다.
  const request = async () => {
    try {
      // 권한 창을 띄웁니다(이미 정했으면 창 없이 결과만 돌려줍니다).
      const { granted } = await Location.requestForegroundPermissionsAsync();
      // 거절하면 위치 정렬을 쓸 수 없다고 부른 쪽에 알립니다.
      if (!granted) return false;
      // 권한 요청 자체가 실패하면 거절과 같게 봅니다.
    } catch {
      return false;
    }
    const found = await read();
    setPosition(found);
    // 위치를 얻었는지 true/false로 돌려줍니다.
    return !!found;
  };
  return { position, request };
};

/** 이미 허용한 경우에만 위치를 읽습니다. 화면을 여는 것만으로 권한을 묻지 않습니다. */
export const useAutoPosition = () => {
  const [position, setPosition] = useState<Position | null>(null);
  useEffect(() => {
    // 위치를 기다리는 사이 화면을 떠났으면 상태를 바꾸지 않으려는 표시입니다.
    let active = true;
    // get…은 묻지 않고 지금 권한만 확인합니다(request…는 창을 띄움).
    Location.getForegroundPermissionsAsync()
      // 허용하지 않았으면 위치를 읽지 않습니다.
      .then(({ granted }) => (granted ? read() : null))
      .then((found) => {
        if (active) setPosition(found);
      })
      .catch(() => undefined);
    // effect 정리 함수: 화면이 사라질 때 실행됩니다.
    return () => {
      active = false;
    };
    // 의존성이 비어 있어 화면이 처음 열릴 때 한 번만 실행됩니다.
  }, []);
  return position;
};
