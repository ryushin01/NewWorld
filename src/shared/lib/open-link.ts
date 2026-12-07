// 바깥 주소(웹 페이지, 지도 앱)를 여는 도우미입니다.

import * as Linking from 'expo-linking';
import { Platform } from 'react-native';

/**
 * Linking.openURL은 Promise를 돌려줍니다. then의 두 번째 함수는 실패했을 때 불리므로
 * 성공 → true, 실패 → false로 바꿔, 부르는 쪽이 try/catch 없이 결과만 보게 합니다.
 */
export const openLink = (url: string) =>
  Linking.openURL(url).then(
    () => true,
    () => false,
  );

type MapTarget = { latitude: number; longitude: number; name: string };

export const openInMaps = ({ latitude, longitude, name }: MapTarget) => {
  // 장소 이름에 공백·한글이 있어도 주소가 깨지지 않게 퍼센트 인코딩합니다.
  const label = encodeURIComponent(name);
  return openLink(
    // iOS는 Apple 지도 주소, Android는 geo: 형식(지도 앱 아무거나 받음)을 씁니다.
    Platform.OS === 'ios'
      ? `https://maps.apple.com/?ll=${latitude},${longitude}&q=${label}`
      : `geo:${latitude},${longitude}?q=${latitude},${longitude}(${label})`,
  );
};
