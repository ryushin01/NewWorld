// 지도 탭입니다. 지도 위에 동기화 띠·떠 있는 버튼을 두고, 아래에서 끌어 올리는 시트에 검색·기록·장소 요약을 보여 줍니다.

import BottomSheet from '@gorhom/bottom-sheet';
import * as Haptics from 'expo-haptics';
import * as Location from 'expo-location';
import { useRouter } from 'expo-router';
import { useEffect, useEffectEvent, useMemo, useRef, useState, type ReactNode } from 'react';
import { Alert, useWindowDimensions } from 'react-native';
import type { LatLng, MapType } from 'react-native-maps';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { View, YStack } from 'tamagui';
import { useCheckins } from '@/entities/checkin';
import { DESTINATIONS } from '@/entities/destination';
import { usePlaces } from '@/entities/place';
import { mergeCatalogPlaces } from '@/features/destination-save';
import type { Place } from '@/shared/api';
import { AppIcon, Touchable, useColors, Layers, LocateFixed, Plus } from '@/shared/ui';
import { HomeContent, PlaceSummary, type KindFilter } from '@/widgets/home-sheet';
import { SyncBanner } from '@/widgets/sync-banner';
import { PlaceMap, type PlaceMapHandle } from '@/widgets/place-map';

/** 시트를 접었을 때의 높이(px). 지도의 아래 여백과 버튼 위치도 이 값을 기준으로 합니다. */
const SHEET_COLLAPSED = 300;

/** 지도 위에 떠 있는 둥근 버튼(장소 추가·지도 종류·현재 위치)의 틀입니다. */
const FloatingButton = ({
  label,
  onPress,
  children,
  testID,
}: {
  label: string;
  onPress: () => void;
  children: ReactNode;
  testID: string;
}) => (
  <Touchable
    testID={testID}
    onPress={onPress}
    accessibilityLabel={label}
    width={48}
    height={48}
    borderRadius={24}
    backgroundColor="surface"
    alignItems="center"
    justifyContent="center"
    boxShadow="0 2px 6px #00000029"
  >
    {children}
  </Touchable>
);

export const MapPage = () => {
  const router = useRouter();
  // 시트 배경·손잡이 색을 테마에서 가져옵니다.
  const colors = useColors();
  const { top } = useSafeAreaInsets();
  // 화면 높이로 시트 위치와 버튼 위치를 계산합니다.
  const { height } = useWindowDimensions();
  // 지도를 코드로 움직일 때(이동·맞추기) 쓰는 핸들입니다.
  const mapRef = useRef<PlaceMapHandle>(null);
  // 시트를 코드로 올리거나 내릴 때 쓰는 ref입니다.
  const sheetRef = useRef<BottomSheet>(null);
  // 시트의 위치를 UI 스레드에서 받아, 떠 있는 버튼이 시트를 따라 움직이게 합니다.
  const sheetPosition = useSharedValue(height - SHEET_COLLAPSED);

  const places = usePlaces();
  const checkins = useCheckins();
  // 현장 인증한 여행지 id 모음입니다. 핀 모양과 "현장 인증" 필터에 씁니다.
  const verifiedIds = useMemo(
    () => new Set((checkins.data ?? []).map((item) => item.catalogId)),
    [checkins.data],
  );
  // 시트의 필터 칩과 태그가 고른 값입니다.
  const [filter, setFilter] = useState<KindFilter>('all');
  const [tag, setTag] = useState<string | null>(null);
  // 지도에서 고른 장소입니다. 있으면 시트가 요약을 보여 줍니다.
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // 일반 지도와 위성(hybrid) 지도를 오갑니다.
  const [mapType, setMapType] = useState<MapType>('standard');
  // 위치 권한을 받은 뒤에만 지도에 내 위치 점을 보여 줍니다.
  const [locationGranted, setLocationGranted] = useState(false);

  // 카탈로그 여행지에 내가 저장한 장소를 합쳐, 지도에 올릴 전체 목록을 만듭니다.
  const allPlaces = useMemo(
    () => mergeCatalogPlaces(DESTINATIONS, places.data ?? []),
    [places.data],
  );
  // 종류 필터와 태그로 지도에 보일 핀을 거릅니다.
  const visiblePlaces = useMemo(
    () =>
      allPlaces.filter(
        (place) =>
          (filter === 'all' ||
            (filter === 'verified'
              ? !!place.catalogId && verifiedIds.has(place.catalogId)
              : place.kind === filter)) &&
          (!tag || place.tags.includes(tag)),
      ),
    [allPlaces, filter, tag, verifiedIds],
  );
  // 필터 칩에 쓸 태그입니다. 중복을 없애고 12개까지만 보여 줍니다.
  const tags = useMemo(
    () => [...new Set(allPlaces.flatMap((place) => place.tags))].slice(0, 12),
    [allPlaces],
  );
  // 고른 장소 id로 전체 목록에서 장소를 찾습니다.
  const selected = allPlaces.find((place) => place.id === selectedId) ?? null;

  // 인증한 곳은 세계 곳곳에 흩어져 있으므로, 현장 인증 필터에서는 지도에 보이는 핀이 모두 들어오게 맞춥니다.
  // 인증 목록이 늦게 오거나 태그를 바꿔 보이는 핀이 달라지면 다시 맞춥니다. id를 이은 글자를 열쇠로 써서 내용이 같으면 다시 맞추지 않습니다.
  const verifiedKey = filter === 'verified' ? visiblePlaces.map((place) => place.id).join(',') : '';
  // useEffectEvent: 최신 visiblePlaces를 읽지만 effect의 의존성에는 넣지 않아도 되는 함수입니다.
  // 예전에는 eslint-disable로 의존성 경고를 껐는데, 이제 그럴 필요가 없습니다.
  const fitVisiblePlaces = useEffectEvent(() => {
    mapRef.current?.fit(visiblePlaces.map(({ latitude, longitude }) => ({ latitude, longitude })));
  });
  useEffect(() => {
    if (verifiedKey) fitVisiblePlaces();
  }, [verifiedKey]);

  const selectPlace = (place: Place) => {
    // 핀을 누르면 가볍게 진동합니다.
    Haptics.selectionAsync();
    setSelectedId(place.id);
    // 시트를 접힌 높이(첫 snapPoint)로 맞춰 고른 장소의 요약을 보여 줍니다.
    sheetRef.current?.snapToIndex(0);
    mapRef.current?.focus({ latitude: place.latitude, longitude: place.longitude }, 0.6);
  };

  const moveToCurrentLocation = async () => {
    const { granted } = await Location.requestForegroundPermissionsAsync();
    if (!granted) {
      Alert.alert('위치 권한 필요', '현재 위치를 보려면 설정에서 위치 권한을 허용해 주세요.');
      return;
    }
    // 권한을 받은 뒤에야 지도에 내 위치 점을 켭니다.
    setLocationGranted(true);
    try {
      const { coords } = await Location.getCurrentPositionAsync({
        // 배터리를 아끼는 중간 정확도로 충분합니다.
        accuracy: Location.Accuracy.Balanced,
      });
      mapRef.current?.focus({ latitude: coords.latitude, longitude: coords.longitude }, 0.05);
      // 위치 서비스가 꺼졌거나 시간이 초과된 경우입니다.
    } catch {
      Alert.alert('현재 위치를 찾지 못했습니다', '잠시 후 다시 시도해 주세요.');
    }
  };

  // 지도를 길게 누른 자리로 위치 고르기 화면을 엽니다.
  const pickOnMap = ({ latitude, longitude }: LatLng) => {
    // 길게 눌렀음을 진동으로 알립니다.
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    router.push(`/map-pick?lat=${latitude}&lng=${longitude}`);
  };

  // 지도 버튼이 시트 위를 따라 움직이고, 시트를 거의 다 올리면 사라집니다.
  const floatingStyle = useAnimatedStyle(() => ({
    position: 'absolute',
    right: 16,
    bottom: Math.max(height - sheetPosition.value, SHEET_COLLAPSED) + 12,
    // 시트를 화면 위쪽 35%보다 높이 올리면 버튼을 숨깁니다.
    opacity: sheetPosition.value < height * 0.35 ? 0 : 1,
  }));

  return (
    <View flex={1} backgroundColor="surface">
      <PlaceMap
        ref={mapRef}
        places={visiblePlaces}
        verifiedIds={verifiedIds}
        mapType={mapType}
        showsUserLocation={locationGranted}
        // 접힌 시트에 가리지 않게 지도 아래쪽에 여백을 줍니다.
        bottomInset={SHEET_COLLAPSED}
        onSelectPlace={selectPlace}
        // 빈 지도를 누르면 선택을 풀고 시트를 목록으로 되돌립니다.
        onPressMap={() => setSelectedId(null)}
        onLongPressMap={pickOnMap}
      />
      {/* 동기화 대기·실패 띠를 상태 표시줄 아래 오른쪽에 띄웁니다. */}
      <View position="absolute" top={top + 8} left={16} right={16} alignItems="flex-end">
        <SyncBanner />
      </View>
      {/* 시트를 끌어 올리면 따라 움직이는 버튼 묶음입니다. 스타일은 UI 스레드에서 계산됩니다. */}
      <Animated.View style={floatingStyle}>
        <YStack gap={10}>
          <FloatingButton
            testID="add-place-here"
            label="지도에서 장소 추가"
            onPress={() => router.push('/map-pick')}
          >
            <AppIcon icon={Plus} size={24} color="ink" strokeWidth={1.75} />
          </FloatingButton>
          <FloatingButton
            testID="toggle-map-type"
            label={mapType === 'standard' ? '위성 지도로 보기' : '일반 지도로 보기'}
            // setState에 함수를 넘기면 바로 전 값을 받아 다음 값을 계산합니다(연속으로 눌러도 정확).
            onPress={() => setMapType((type) => (type === 'standard' ? 'hybrid' : 'standard'))}
          >
            <AppIcon icon={Layers} size={22} color="ink" strokeWidth={1.75} />
          </FloatingButton>
          <FloatingButton
            testID="current-location"
            label="현재 위치로 이동"
            onPress={moveToCurrentLocation}
          >
            <AppIcon icon={LocateFixed} size={22} color="ink" strokeWidth={1.75} />
          </FloatingButton>
        </YStack>
      </Animated.View>
      <BottomSheet
        ref={sheetRef}
        // 처음에는 접힌 높이(snapPoints의 첫 값)로 시작합니다.
        index={0}
        // 접힌 높이와 화면의 88% 두 단계로만 멈춥니다.
        snapPoints={[SHEET_COLLAPSED, '88%']}
        // 내용 높이로 시트를 맞추지 않고 위 두 높이(snapPoints)만 씁니다.
        enableDynamicSizing={false}
        // 시트가 움직이는 위치를 shared value로 받아, 떠 있는 버튼이 따라가게 합니다.
        animatedPosition={sheetPosition}
        backgroundStyle={{
          borderTopLeftRadius: 20,
          borderTopRightRadius: 20,
          backgroundColor: colors.surface,
        }}
        handleIndicatorStyle={{ backgroundColor: colors.muted, width: 36 }}
        style={{ shadowColor: '#000000', shadowOpacity: 0.12, shadowRadius: 12, elevation: 8 }}
        // 시트 자체를 하나의 요소로 묶지 않아, 안의 버튼을 화면 낭독기가 하나씩 읽습니다.
        accessible={false}
      >
        {/* 장소를 고르면 요약을, 아니면 필터와 목록을 시트에 보여 줍니다. */}
        {selected ? (
          <PlaceSummary place={selected} onClose={() => setSelectedId(null)} />
        ) : (
          <HomeContent
            filter={filter}
            onChangeFilter={setFilter}
            tags={tags}
            tag={tag}
            onChangeTag={setTag}
          />
        )}
      </BottomSheet>
    </View>
  );
};
