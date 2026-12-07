// 지도 탭의 지도입니다. 장소를 핀·묶음으로 그리고, 바깥(지도 화면)에서 "이 좌표로 이동", "모두 보이게 맞춤"을 부를 수 있습니다.

import { useImperativeHandle, useMemo, useRef, useState, type Ref } from 'react';
import { StyleSheet } from 'react-native';
import MapView, { Marker, type LatLng, type MapType, type Region } from 'react-native-maps';
import { View } from 'tamagui';
import { KIND_META } from '@/entities/place';
import type { Place } from '@/shared/api';
import { DEFAULT_REGION } from '@/shared/config';
import { AppMapView, AppText } from '@/shared/ui';
import { createPlaceIndex, getMapItems } from './cluster';
import { PlaceMarker } from './place-marker';

/** ref로 바깥에 내놓는 명령들의 모양입니다. */
export type PlaceMapHandle = {
  focus: (coordinate: LatLng, delta?: number) => void;
  // 여러 곳이 모두 보이도록 지도를 맞춥니다.
  fit: (coordinates: LatLng[]) => void;
};

type PlaceMapProps = {
  places: Place[];
  // 현장 인증한 여행지의 catalogId 모음. ReadonlySet은 읽기만 하는 Set 타입입니다.
  verifiedIds?: ReadonlySet<string>;
  mapType: MapType;
  showsUserLocation: boolean;
  bottomInset: number;
  onSelectPlace: (place: Place) => void;
  onPressMap: () => void;
  onLongPressMap: (coordinate: LatLng) => void;
  // React 19부터 함수 컴포넌트도 ref를 일반 prop으로 받습니다. forwardRef로 감쌀 필요가 없습니다.
  ref?: Ref<PlaceMapHandle>;
};

export const PlaceMap = ({
  places,
  verifiedIds,
  mapType,
  showsUserLocation,
  bottomInset,
  onSelectPlace,
  onPressMap,
  onLongPressMap,
  ref,
}: PlaceMapProps) => {
  // 진짜 지도 객체입니다. 아래 focus·fit이 이것을 움직입니다.
  const mapRef = useRef<MapView>(null);
  // 지금 보이는 영역. 움직임이 끝날 때마다 바꿔 그에 맞는 묶음을 다시 구합니다.
  const [region, setRegion] = useState<Region>(DEFAULT_REGION);
  // useMemo는 의존성(places)이 바뀔 때만 다시 계산하고, 그 밖의 렌더에서는 지난 결과를 다시 씁니다.
  const index = useMemo(() => createPlaceIndex(places), [places]);
  const items = useMemo(() => getMapItems(index, region), [index, region]);

  // 타입['열쇠']는 그 속성의 타입만 꺼내는 문법입니다. 매개변수 타입을 다시 적지 않아도 됩니다.
  const focus: PlaceMapHandle['focus'] = (coordinate, delta = 0.05) => {
    // 350ms 동안 움직여 그 좌표가 가운데 오게 합니다. delta가 작을수록 더 확대됩니다.
    mapRef.current?.animateToRegion(
      { ...coordinate, latitudeDelta: delta, longitudeDelta: delta },
      350,
    );
  };
  const fit: PlaceMapHandle['fit'] = (coordinates) => {
    if (coordinates.length === 0) return;
    // 한 곳이면 fitToCoordinates가 지나치게 확대하므로 적당한 배율로 이동합니다.
    if (coordinates.length === 1) {
      focus(coordinates[0], 0.6);
      return;
    }
    // 아래 시트가 지도를 가리므로 아래쪽 여백을 시트 높이만큼 더 둡니다.
    mapRef.current?.fitToCoordinates(coordinates, {
      edgePadding: { top: 80, right: 60, bottom: bottomInset + 60, left: 60 },
      animated: true,
    });
  };
  // 바깥의 ref.current에 지도 객체 전체가 아니라 이 두 명령만 내놓습니다(필요한 것만 공개).
  useImperativeHandle(ref, () => ({ focus, fit }));

  return (
    <AppMapView
      ref={mapRef}
      testID="place-map"
      // 지도가 부모 전체를 채웁니다.
      style={StyleSheet.absoluteFill}
      // 처음 한 번만 쓰는 시작 영역입니다. 이후 이동은 focus·fit과 사용자 조작이 맡습니다.
      initialRegion={DEFAULT_REGION}
      mapType={mapType}
      showsUserLocation={showsUserLocation}
      // 지도 기본 버튼(내 위치·나침반·Android 도구 막대)은 끕니다.
      showsMyLocationButton={false}
      showsCompass={false}
      toolbarEnabled={false}
      // 지도 안의 로고·현재 위치 표시가 시트에 가리지 않게 아래를 비웁니다.
      mapPadding={{ top: 0, left: 0, right: 0, bottom: bottomInset }}
      onRegionChangeComplete={setRegion}
      // 핀을 누를 때도 지도 onPress가 함께 불리므로, 그때는 빈 곳을 누른 것으로 보지 않습니다.
      onPress={(event) => {
        if (event.nativeEvent.action !== 'marker-press') onPressMap();
      }}
      // 길게 누른 자리에 새 장소를 만들 수 있게 좌표를 넘깁니다.
      onLongPress={(event) => onLongPressMap(event.nativeEvent.coordinate)}
    >
      {/* 장소 하나는 PlaceMarker, 묶음은 개수가 적힌 원 마커로 그립니다. */}
      {items.map((item) =>
        item.type === 'place' ? (
          <PlaceMarker
            key={item.place.id}
            testID={`pin-${item.place.id}`}
            coordinate={{ latitude: item.place.latitude, longitude: item.place.longitude }}
            kind={item.place.kind}
            // catalogId가 있고 인증한 목록에 들어 있으면 인증 핀입니다.
            verified={!!item.place.catalogId && !!verifiedIds?.has(item.place.catalogId)}
            label={`${KIND_META[item.place.kind].label}, ${item.place.name}${
              item.place.catalogId && verifiedIds?.has(item.place.catalogId) ? ', 현장 인증' : ''
            }`}
            onPress={() => onSelectPlace(item.place)}
          />
        ) : (
          <Marker
            // 묶음 개수가 바뀌면 key도 바꿔 새로 그립니다(추적을 꺼 둔 마커는 내용이 바뀌어도 다시 그려지지 않음).
            key={`cluster-${item.id}-${item.count}`}
            coordinate={{ latitude: item.latitude, longitude: item.longitude }}
            // 마커 안 뷰의 변화를 계속 지켜보지 않게 해 지도가 버벅이지 않습니다.
            tracksViewChanges={false}
            accessibilityLabel={`장소 ${item.count}개 묶음, 확대`}
            // 묶음을 누르면 그 묶음이 풀리는 확대 단계로 이동합니다. regionToZoom의 반대 계산입니다.
            onPress={() => {
              const delta = 360 / 2 ** item.expansionZoom;
              focus({ latitude: item.latitude, longitude: item.longitude }, delta);
            }}
          >
            <View
              width={40}
              height={40}
              borderRadius={20}
              backgroundColor="ink"
              borderWidth={2}
              borderColor="surface"
              alignItems="center"
              justifyContent="center"
            >
              <AppText tone="inverse" bold size="caption">
                {item.count}
              </AppText>
            </View>
          </Marker>
        ),
      )}
    </AppMapView>
  );
};
