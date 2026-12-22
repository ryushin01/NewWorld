// 여정 상세 화면. 지도에 들를 곳을 선으로 잇고, 여정 이름으로 체크리스트를 만들 수 있습니다.

import * as Crypto from 'expo-crypto';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Alert, ScrollView } from 'react-native';
import { Polyline } from 'react-native-maps';
import { toast } from 'sonner-native';
import { View, XStack, YStack } from 'tamagui';
import {
  buildDefaultItems,
  buildFantasyItems,
  LIST_NAME_LIMIT,
  useChecklist,
  useUpsertChecklist,
} from '@/entities/checklist';
import { findDestination, type Destination } from '@/entities/destination';
import { KindIcon, usePlaces } from '@/entities/place';
import { formatTripDates, useDeleteTrip, useTrip } from '@/entities/trip';
import { savedByCatalogId } from '@/features/destination-save';
import { toErrorMessage, useSubmitLock } from '@/shared/lib';
import {
  AppMapView,
  AppText,
  Button,
  Divider,
  Header,
  HeaderTextButton,
  ListRow,
  LoadingView,
  MessageView,
  useColors,
  pullToRefresh,
  RefreshButton,
  useRefresh,
} from '@/shared/ui';
import { PlaceMarker } from '@/widgets/place-map';

/** 가까운 곳만 있어도 지도가 너무 확대되지 않게 최소 폭을 둡니다. PADDING은 가장자리 여유(1.5배)입니다. */
const MIN_DELTA = 2;
const PADDING = 1.5;

/** 들를 곳이 모두 보이는 지도 영역(가운데와 폭)을 구합니다. */
const regionOf = (stops: Destination[]) => {
  const latitudes = stops.map((stop) => stop.latitude);
  const longitudes = stops.map((stop) => stop.longitude);
  const [north, south] = [Math.max(...latitudes), Math.min(...latitudes)];
  const [east, west] = [Math.max(...longitudes), Math.min(...longitudes)];
  return {
    latitude: (north + south) / 2,
    longitude: (east + west) / 2,
    latitudeDelta: Math.max((north - south) * PADDING, MIN_DELTA),
    longitudeDelta: Math.max((east - west) * PADDING, MIN_DELTA),
  };
};

export const TripDetailPage = () => {
  const router = useRouter();
  // 지도에 그릴 선의 색에 씁니다.
  const colors = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const trip = useTrip(id);
  // 다녀온 곳을 표시하려고 내 장소 목록을 불러옵니다.
  const places = usePlaces();
  // 이 여정 이름의 목록이 이미 있는지 확인하는 데 씁니다.
  const checklist = useChecklist();
  // 여정과 다녀옴 표시(장소), 체크리스트 유무를 함께 다시 불러옵니다.
  const refresh = useRefresh(trip, places, checklist);
  const upsert = useUpsertChecklist();
  const remove = useDeleteTrip();
  // 체크리스트 만들기를 빠르게 두 번 눌러도 한 번만 만들게 막습니다.
  const creating = useSubmitLock();

  // 여정을 아직 못 불러왔으면 로딩이나 "찾을 수 없음" 화면을 먼저 보여 줍니다.
  if (!trip.data) {
    return (
      <View flex={1} backgroundColor="surface">
        <Header title="여정" />
        {trip.isPending ? <LoadingView /> : <MessageView message="여정을 찾을 수 없습니다." />}
      </View>
    );
  }

  const data = trip.data;
  // 여정에 담긴 id 중 카탈로그에 있는 여행지만 순서대로 꺼냅니다.
  const stops = data.stops.flatMap((stop) => {
    const found = findDestination(stop);
    return found ? [found] : [];
  });
  const saved = savedByCatalogId(places.data ?? []);
  // 기록을 남긴(다녀온) 여행지 수입니다.
  const visited = stops.filter((stop) => (saved.get(stop.id)?.recordCount ?? 0) > 0).length;
  // 체크리스트 목록 이름의 길이 상한에 맞춰 여정 이름을 자릅니다.
  const listName = data.title.slice(0, LIST_NAME_LIMIT);

  // 이 여정의 목록이 있으면 열고, 없으면 기본 준비물(모두 환상 세계면 환상 준비물)로 만든 뒤 엽니다.
  const openChecklist = () => {
    // 목록 이름을 주소에 실어(한글·공백이 안전하도록 인코딩) 그 목록을 먼저 보여 줍니다.
    const go = () => router.push(`/checklist?list=${encodeURIComponent(listName)}`);
    if ((checklist.data ?? []).some((item) => item.listName === listName)) {
      go();
      return;
    }
    if (!creating.take()) return;
    const build = stops.every((stop) => stop.realm === 'fantasy')
      ? buildFantasyItems
      : buildDefaultItems;
    upsert.mutate(
      // 항목마다 새 UUID를 붙여 이 여정 이름의 목록을 만듭니다.
      build(() => Crypto.randomUUID(), listName),
      {
        // 체크리스트를 만든 뒤에 그 목록 화면을 엽니다.
        onSuccess: go,
        onError: (error) => toast.error(toErrorMessage(error, '체크리스트를 만들지 못했습니다.')),
        onSettled: () => {
          creating.release();
        },
      },
    );
  };

  const confirmDelete = () =>
    // 여정만 지우고 기록은 남는다고 알려 줍니다.
    Alert.alert('여정 삭제', `'${data.title}' 여정을 지웁니다. 기록은 그대로 남습니다.`, [
      { text: '취소', style: 'cancel' },
      {
        text: '삭제',
        style: 'destructive',
        onPress: () =>
          remove.mutate(id, {
            onSuccess: () => router.back(),
            onError: (error) => toast.error(toErrorMessage(error, '삭제하지 못했습니다.')),
          }),
      },
    ]);

  return (
    <View flex={1} backgroundColor="surface">
      <Header
        title="여정"
        right={
          <XStack alignItems="center">
            <HeaderTextButton label="편집" onPress={() => router.push(`/trip/${id}/edit`)} />
            <RefreshButton {...refresh} />
          </XStack>
        }
      />
      <ScrollView
        contentContainerStyle={{ paddingBottom: 40 }}
        // 아래로 당기면 새로 받습니다.
        refreshControl={pullToRefresh(refresh)}
      >
        <YStack padding={20} gap={6}>
          <AppText size="headline" accessibilityRole="header" testID="trip-detail-title">
            {data.title}
          </AppText>
          <AppText tone="muted">{formatTripDates(data)}</AppText>
          <AppText tone="ink">
            {stops.length}곳 중 {visited}곳 다녀옴
          </AppText>
          {data.memo ? <AppText>{data.memo}</AppText> : null}
        </YStack>
        {/* 들를 곳이 있을 때만 지도를 보여 줍니다. */}
        {stops.length > 0 ? (
          <View
            height={200}
            // 지도를 하나의 요소로 묶고, 들를 곳 순서를 레이블로 읽어 줍니다.
            accessible
            accessibilityLabel={`여정 지도, ${stops.map((stop) => stop.name).join(', ')} 순서`}
          >
            <AppMapView
              style={{ flex: 1 }}
              // 요약용 지도라 손가락 동작을 막아 화면 스크롤을 방해하지 않게 하고, 아래 속성들로 확대·회전도 끕니다.
              pointerEvents="none"
              scrollEnabled={false}
              zoomEnabled={false}
              rotateEnabled={false}
              pitchEnabled={false}
              // 들를 곳이 모두 들어오는 영역으로 고정합니다.
              region={regionOf(stops)}
            >
              {/* geodesic은 지구 곡면을 따라 선을 그려, 먼 곳 사이도 실제 경로에 가깝게 보입니다. */}
              <Polyline
                coordinates={stops.map(({ latitude, longitude }) => ({ latitude, longitude }))}
                strokeColor={colors.brandText}
                strokeWidth={3}
                geodesic
              />
              {stops.map((stop) => (
                <PlaceMarker
                  key={stop.id}
                  coordinate={{ latitude: stop.latitude, longitude: stop.longitude }}
                  kind={stop.realm}
                />
              ))}
            </AppMapView>
          </View>
        ) : null}
        {/* 들를 곳을 순서대로 줄로 보여 줍니다. */}
        {stops.map((stop, index) => (
          <YStack key={stop.id}>
            {index > 0 ? <Divider inset={58} /> : null}
            <ListRow
              testID={`trip-stop-${stop.id}`}
              title={`${index + 1}. ${stop.name}`}
              // 기록을 남긴 곳에는 "다녀옴"을 덧붙입니다.
              subtitle={`${stop.location}${(saved.get(stop.id)?.recordCount ?? 0) > 0 ? ' · 다녀옴' : ''}`}
              icon={<KindIcon kind={stop.realm} />}
              chevron
              onPress={() => router.push(`/destination/${stop.id}`)}
            />
          </YStack>
        ))}
        <YStack padding={20} gap={10}>
          <Button
            testID="trip-checklist"
            variant="outline"
            label="이 여정의 체크리스트"
            loading={upsert.isPending}
            onPress={openChecklist}
          />
          <Button
            testID="trip-delete"
            variant="danger"
            label="여정 삭제"
            loading={remove.isPending}
            onPress={confirmDelete}
          />
        </YStack>
      </ScrollView>
    </View>
  );
};
