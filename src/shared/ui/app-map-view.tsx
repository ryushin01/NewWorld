import Constants from 'expo-constants';
import type { ComponentPropsWithRef } from 'react';
import { Platform } from 'react-native';
import MapView from 'react-native-maps';
import { View } from 'tamagui';
import { AppText } from './typography';

/**
 * Android는 Google 지도 API 키가 없으면 지도를 그리려다 앱이 꺼집니다. 키를 넣었는지는 app.config.ts가
 * 빌드할 때 extra.googleMapsConfigured로 남겨 둡니다. iOS는 Apple 지도라 키가 필요 없습니다.
 */
const isMapAvailable =
  Platform.OS !== 'android' || Constants.expoConfig?.extra?.googleMapsConfigured === true;

/**
 * 지도를 그릴 수 없으면 대신 안내를 보여 주는 MapView입니다.
 * ComponentPropsWithRef는 ref까지 포함한 props 타입이라, 받은 ref를 그대로 MapView에 넘길 수 있습니다.
 */
export const AppMapView = ({ children, ref, ...props }: ComponentPropsWithRef<typeof MapView>) => {
  if (!isMapAvailable) {
    return (
      <View
        // 지도의 style(React Native 스타일)을 그대로 넘겨 같은 자리를 차지하게 합니다. 두 라이브러리의 스타일 타입 이름이 달라 맞춥니다.
        style={props.style as never}
        backgroundColor="brandSoft"
        alignItems="center"
        justifyContent="center"
        padding={24}
      >
        <AppText tone="muted" textAlign="center" testID="map-unavailable">
          지도 키가 설정되지 않아 지도를 표시할 수 없습니다.
        </AppText>
      </View>
    );
  }
  return (
    <MapView ref={ref} {...props}>
      {children}
    </MapView>
  );
};
