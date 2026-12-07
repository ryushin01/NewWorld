// react-native-maps는 웹을 지원하지 않아, 웹 번들에서만 metro.config.js가 이 파일로 바꿔 끼웁니다.
// 지도 자리에 안내를 보여 주고 마커·경로는 그리지 않습니다. 지도를 움직이는 명령은 아무 일도 하지 않습니다.

import { useImperativeHandle, type ReactNode, type Ref } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { View } from 'tamagui';
import { AppText } from './typography';

type MapViewProps = {
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
  testID?: string;
  ref?: Ref<unknown>;
};

/** "아무것도 하지 않는 함수". 부르는 쪽이 오류 없이 부를 수 있게 자리만 채웁니다. */
const noop = () => {};

const MapView = ({ style, testID, ref }: MapViewProps) => {
  // useImperativeHandle은 ref.current에 담길 객체를 직접 정합니다. 지도 화면이 부르는 메서드 이름을 맞춰 둡니다.
  useImperativeHandle(ref, () => ({
    animateToRegion: noop,
    animateCamera: noop,
    fitToCoordinates: noop,
    fitToElements: noop,
  }));
  return (
    <View
      // 네이티브 지도용 style 타입을 웹 View에 그대로 넘기려고 타입만 맞춥니다.
      style={style as never}
      backgroundColor="brandSoft"
      alignItems="center"
      justifyContent="center"
      // 지도 오른쪽에 뜨는 버튼(48px)에 글자가 가리지 않게 좌우를 넉넉히 비웁니다.
      paddingVertical={24}
      paddingHorizontal={72}
      testID={testID}
    >
      <AppText tone="muted" textAlign="center" wordBreak="keep-all" testID="map-unavailable">
        웹 데모에서는 지도를 표시하지 않습니다. 지도와 핀은 iOS·Android 앱에서 볼 수 있습니다.
      </AppText>
    </View>
  );
};

/** null을 돌려주는 컴포넌트는 화면에 아무것도 그리지 않습니다. Marker 등 지도 안 요소를 모두 이것으로 바꿉니다. */
const Nothing = () => null;

export const Marker = Nothing;
export const Polyline = Nothing;
export const Polygon = Nothing;
export const Circle = Nothing;
export const Callout = Nothing;
export const PROVIDER_DEFAULT = undefined;
export const PROVIDER_GOOGLE = 'google';
/** 원래 패키지처럼 기본 내보내기가 MapView여야 `import MapView from 'react-native-maps'`가 그대로 동작합니다. */
export default MapView;
