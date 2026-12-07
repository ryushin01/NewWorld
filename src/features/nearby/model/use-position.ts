// "가까운 순" 정렬에 쓰는 현재 위치 훅입니다.

import * as Location from 'expo-location';
import { useEffect, useState } from 'react';

type Position = { latitude: number; longitude: number };

/** 위치를 한 번 읽습니다. 실패하면(GPS 꺼짐 등) null입니다. */
const read = async (): Promise<Position | null> => {
  try {
    const { coords } = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });
    return { latitude: coords.latitude, longitude: coords.longitude };
  } catch {
    return null;
  }
};

/** 사용자가 요청할 때만 권한을 묻고 현재 위치를 가져옵니다. */
export const usePosition = () => {
  const [position, setPosition] = useState<Position | null>(null);
  // 허용하고 위치를 받으면 true를 돌려줘, 부른 쪽이 정렬을 바꿀지 정합니다.
  const request = async () => {
    try {
      const { granted } = await Location.requestForegroundPermissionsAsync();
      if (!granted) return false;
    } catch {
      return false;
    }
    const found = await read();
    setPosition(found);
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
      .then(({ granted }) => (granted ? read() : null))
      .then((found) => {
        if (active) setPosition(found);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);
  return position;
};
