// 지도를 움직여 가운데 핀 자리를 새 장소 위치로 고르는 화면입니다.

import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet } from 'react-native';
import type { Region } from 'react-native-maps';
import { View, YStack } from 'tamagui';
import { backend } from '@/shared/api';
import { DEFAULT_REGION } from '@/shared/config';
import { formatCoordinate } from '@/shared/lib';
import { AppMapView, AppText, BottomCta, Header } from '@/shared/ui';

/** 가운데 핀 그림의 크기(px)입니다. 핀 끝이 화면 중앙 좌표를 가리키도록 아래 위치 계산에 씁니다. */
const PIN_WIDTH = 40;
const PIN_HEIGHT = 50;

export const MapPickPage = () => {
  const router = useRouter();
  const params = useLocalSearchParams<{ lat?: string; lng?: string }>();
  // 처음 위치는 한 번만 정합니다(배열의 첫 값만 꺼내 setter는 쓰지 않음).
  const [initial] = useState<Region>(() =>
    params.lat && params.lng
      ? {
          latitude: Number(params.lat),
          longitude: Number(params.lng),
          latitudeDelta: 0.02,
          longitudeDelta: 0.02,
        }
      : DEFAULT_REGION,
  );
  // 지도 중앙(핀이 가리키는) 좌표입니다. 지도가 멈출 때마다 바뀝니다.
  const [center, setCenter] = useState(initial);

  // 가운데 좌표의 주소. 소수 다섯 자리(약 1m)로 키를 만들어 거의 같은 자리는 다시 묻지 않습니다.
  const address = useQuery({
    queryKey: ['reverse-geocode', center.latitude.toFixed(5), center.longitude.toFixed(5)],
    queryFn: () => backend.search.reverseGeocode(center.latitude, center.longitude),
    // 주소 조회 결과는 기기 저장소에 남기지 않습니다.
    meta: { persist: false },
    // 화면을 벗어난 뒤 1분이 지나면 캐시를 버립니다.
    gcTime: 60 * 1000,
    // 실패하면 한 번만 다시 시도합니다.
    retry: 1,
  });

  const confirm = () => {
    // URLSearchParams는 값에 한글·공백이 있어도 주소에 맞게 바꿔 줍니다.
    const query = new URLSearchParams({
      lat: String(center.latitude),
      lng: String(center.longitude),
      // 주소를 못 찾았으면 빈 글자로 넘겨 좌표만 저장하게 합니다.
      address: address.data ?? '',
    });
    // replace라서 확인한 뒤 뒤로 가기로 이 지도 화면에 돌아오지 않습니다.
    router.replace(`/place/new?${query}`);
  };

  return (
    <View flex={1} backgroundColor="surface">
      <Header title="지도에서 설정" />
      <View flex={1}>
        <AppMapView
          testID="map-pick"
          // 지도를 부모 View 전체에 깔고, 핀 그림을 그 위에 얹습니다.
          style={StyleSheet.absoluteFill}
          // 처음 한 번만 이 영역으로 시작하고, 이후 움직임은 지도가 스스로 관리합니다.
          initialRegion={initial}
          // 지도를 움직이다 멈출 때마다 가운데 좌표를 갱신합니다.
          onRegionChangeComplete={setCenter}
          // 기본으로 뜨는 나침반과 안드로이드 도구 막대를 숨겨 화면을 단순하게 합니다.
          showsCompass={false}
          toolbarEnabled={false}
        />
        <View
          position="absolute"
          // 핀 그림의 아래쪽 끝 가운데가 화면 중앙을 가리키도록 위치를 당깁니다.
          top="50%"
          left="50%"
          marginLeft={-PIN_WIDTH / 2}
          marginTop={-PIN_HEIGHT}
          // 핀 그림은 지도 위에 떠 있기만 하고 손가락 동작은 아래 지도로 넘깁니다.
          pointerEvents="none"
        >
          <Image
            source={require('~/assets/pins/real.png')}
            style={{ width: PIN_WIDTH, height: PIN_HEIGHT }}
            accessibilityLabel="지도 중앙의 선택 위치"
          />
        </View>
      </View>
      <YStack padding={20} gap={4} accessibilityLiveRegion="polite">
        <AppText size="row" tone="ink" numberOfLines={2}>
          {address.isPending
            ? '주소를 찾는 중입니다.'
            : address.data || '주소를 찾지 못했습니다. 좌표로 저장할 수 있습니다.'}
        </AppText>
        <AppText size="caption" tone="muted">
          위도·경도 {formatCoordinate(center.latitude, center.longitude)}
        </AppText>
      </YStack>
      <BottomCta testID="map-pick-confirm" label="이 위치로 설정" onPress={confirm} />
    </View>
  );
};
