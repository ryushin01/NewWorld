// 실존·환상 탭의 여행지 목록 화면입니다. 두 탭은 같은 컴포넌트에 세계(realm)만 바꿔 씁니다.

import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import { useDeferredValue, useMemo, useState } from 'react';
import { ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { toast } from 'sonner-native';
import { View, XStack, YStack } from 'tamagui';
import {
  DESTINATIONS,
  DestinationCard,
  FANTASY_GROUPS,
  LORE_LABELS,
  LORES_BY_REALM,
  type Lore,
  pickDaily,
  REAL_GROUPS,
  searchDestinations,
  TodayCard,
} from '@/entities/destination';
import { usePlaces } from '@/entities/place';
import { savedByCatalogId, useToggleWish } from '@/features/destination-save';
import { usePosition } from '@/features/nearby';
import type { PlaceKind } from '@/shared/api';
import { distanceKm, formatDistance, toErrorMessage, useToday } from '@/shared/lib';
import { AppText, Button, Chip, Field, MessageView, RefreshButton, useRefresh } from '@/shared/ui';
import { SyncBanner } from '@/widgets/sync-banner';

/** 탭(세계)마다 다른 제목·부제·검색 입력 예시입니다. */
const COPY: Record<PlaceKind, { title: string; subtitle: string; placeholder: string }> = {
  real: {
    title: '실존 유적',
    subtitle: '역사가 남아 지금도 찾아갈 수 있는 곳',
    placeholder: '예: 피라미드, 페루, 마야',
  },
  fantasy: {
    title: '환상 세계',
    subtitle: '신화와 전설로만 닿을 수 있는 곳',
    placeholder: '예: 아발론, 저승, 낙원',
  },
};

const WorldPage = ({ realm }: { realm: PlaceKind }) => {
  const router = useRouter();
  // 상태 표시줄 높이만큼 목록 머리 위쪽을 띄웁니다.
  const { top } = useSafeAreaInsets();
  const places = usePlaces();
  // 하트·다녀옴 표시의 바탕인 내 장소를 다시 불러옵니다(여행지 목록 자체는 앱에 든 카탈로그).
  const refresh = useRefresh(places);
  const toggleWish = useToggleWish();
  const [keyword, setKeyword] = useState('');
  const [group, setGroup] = useState<string | null>(null);
  const [lore, setLore] = useState<Lore | null>(null);
  // "가까운 순" 정렬을 켰는지 여부입니다.
  const [nearby, setNearby] = useState(false);
  // position은 현재 위치(권한이 있을 때), request는 위치 권한을 요청하는 함수입니다.
  const { position, request } = usePosition();
  const copy = COPY[realm];
  // 실존은 대륙, 환상은 전승권으로 묶어 칩을 만듭니다.
  const groups = realm === 'real' ? REAL_GROUPS : FANTASY_GROUPS;

  // 카탈로그 id로 내가 저장한 여행지를 찾습니다. 하트·다녀옴 표시에 씁니다.
  const saved = useMemo(() => savedByCatalogId(places.data ?? []), [places.data]);
  // 빈 검색어는 이 세계의 모든 여행지를 돌려줍니다.
  const all = useMemo(() => searchDestinations('', realm), [realm]);
  // 자정이 지나면 새 날짜가 되어 오늘의 여행지도 바뀝니다.
  const date = useToday();
  const today = useMemo(() => pickDaily(DESTINATIONS, realm, date), [realm, date]);
  // 기록을 남긴(다녀온) 여행지 수입니다.
  const visitedCount = all.filter((item) => (saved.get(item.id)?.recordCount ?? 0) > 0).length;
  // useDeferredValue: 입력 칸은 친 글자를 바로 보여 주고, 무거운 목록 계산은 급한 일이 끝난 뒤 따라옵니다.
  const deferredKeyword = useDeferredValue(keyword);
  const data = useMemo(() => {
    const found = searchDestinations(deferredKeyword, realm).filter(
      (item) => (!group || item.group === group) && (!lore || item.lore === lore),
    );
    // "가까운 순"이 켜져 있고 현재 위치를 알 때만 거리순으로 정렬합니다.
    if (!nearby || !position) return found;
    // found는 filter가 만든 새 배열이라 그대로 정렬해도 카탈로그 원본은 바뀌지 않습니다.
    return found.sort((a, b) => distanceKm(position, a) - distanceKm(position, b));
  }, [deferredKeyword, group, lore, nearby, position, realm]);

  const toggleNearby = async () => {
    if (nearby) {
      setNearby(false);
      return;
    }
    // 위치를 이미 알거나 권한 요청이 받아들여지면 켜고, 거절되면 안내만 합니다.
    if (position || (await request())) setNearby(true);
    else toast.warning('가까운 순으로 보려면 위치 권한을 허용해 주세요.');
  };

  return (
    <View flex={1} backgroundColor="surface">
      <FlashList
        data={data}
        keyExtractor={(item) => item.id}
        // 목록을 아래로 당기면 새로 받습니다.
        onRefresh={refresh.refresh}
        refreshing={refresh.refreshing}
        // 키보드가 열린 채로 칩을 눌러도 키보드만 닫히지 않고 누름이 먹힙니다.
        keyboardShouldPersistTaps="handled"
        // 목록을 끌면 키보드가 내려갑니다.
        keyboardDismissMode="on-drag"
        // 목록 위의 제목·검색·필터를 목록의 머리로 넣어 함께 스크롤되게 합니다.
        ListHeaderComponent={
          <YStack paddingTop={top + 16} paddingBottom={16} gap={14}>
            <XStack paddingHorizontal={20} justifyContent="space-between" alignItems="flex-start">
              <YStack flex={1} gap={2}>
                <AppText size="headline" accessibilityRole="header">
                  {copy.title}
                </AppText>
                <AppText tone="muted">{copy.subtitle}</AppText>
                <AppText testID={`world-progress-${realm}`} size="caption" tone="ink">
                  {all.length}곳 중 {visitedCount}곳 다녀옴
                </AppText>
              </YStack>
              {/* 동기화 대기·실패가 있을 때 알리는 띠입니다. */}
              <SyncBanner />
              {/* 당길 수 없는 환경을 위한 새로 고침 버튼입니다. */}
              <RefreshButton {...refresh} />
            </XStack>
            {/* 오늘의 여행지가 있을 때만 카드를 보여 줍니다. */}
            {today ? (
              <View paddingHorizontal={20}>
                <TodayCard
                  destination={today}
                  onPress={() => router.push(`/destination/${today.id}`)}
                />
              </View>
            ) : null}
            <XStack paddingHorizontal={20} gap={8}>
              <View flex={1}>
                <Button
                  testID={`world-courses-${realm}`}
                  variant="outline"
                  label="코스"
                  onPress={() => router.push('/courses')}
                />
              </View>
              <View flex={1}>
                <Button
                  testID={`world-timeline-${realm}`}
                  variant="outline"
                  label="연대표"
                  onPress={() => router.push('/timeline')}
                />
              </View>
              <View flex={1}>
                <Button
                  testID={`world-passport-${realm}`}
                  variant="outline"
                  label="여권"
                  onPress={() => router.push('/passport')}
                />
              </View>
            </XStack>
            <View paddingHorizontal={20}>
              <Field
                testID={`world-search-${realm}`}
                label="여행지 검색"
                placeholder={copy.placeholder}
                value={keyword}
                onChangeText={setKeyword}
                returnKeyType="search"
              />
            </View>
            <XStack
              paddingHorizontal={20}
              gap={8}
              // 이야기 종류 칩 중 하나만 고르는 묶음입니다.
              accessibilityRole="radiogroup"
              accessibilityLabel="분류"
            >
              <Chip
                testID={`world-lore-all-${realm}`}
                label="모든 이야기"
                selected={lore === null}
                onPress={() => setLore(null)}
              />
              {/* 이 세계에 있는 이야기 종류만 칩으로 보여 줍니다. */}
              {LORES_BY_REALM[realm].map((item) => (
                <Chip
                  key={item}
                  testID={`world-lore-${item}`}
                  label={LORE_LABELS[item]}
                  selected={lore === item}
                  onPress={() => setLore(item)}
                />
              ))}
            </XStack>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ paddingHorizontal: 20 }}
            >
              <XStack
                gap={8}
                accessibilityRole="radiogroup"
                accessibilityLabel={realm === 'real' ? '대륙' : '전승권'}
              >
                <Chip
                  testID={`world-group-all-${realm}`}
                  label="전체"
                  selected={group === null}
                  onPress={() => setGroup(null)}
                />
                {/* 가까운 순은 현실의 유적에만 있습니다(환상 세계의 좌표는 연고지라 의미가 다름). */}
                {realm === 'real' ? (
                  <Chip
                    testID="world-nearby"
                    label="가까운 순"
                    selected={nearby}
                    onPress={toggleNearby}
                  />
                ) : null}
                {groups.map((item) => (
                  <Chip
                    key={item}
                    testID={`world-group-${item}`}
                    label={item}
                    selected={group === item}
                    onPress={() => setGroup(item)}
                  />
                ))}
              </XStack>
            </ScrollView>
          </YStack>
        }
        ListEmptyComponent={<MessageView message="조건에 맞는 여행지가 없습니다." />}
        renderItem={({ item }) => {
          // 저장한 적이 있으면 하트·다녀옴 표시에 씁니다.
          const place = saved.get(item.id);
          return (
            <DestinationCard
              destination={item}
              wishlisted={place?.wishlisted ?? false}
              visited={(place?.recordCount ?? 0) > 0}
              // "가까운 순"일 때만 카드에 거리를 보여 줍니다.
              distance={nearby && position ? formatDistance(distanceKm(position, item)) : undefined}
              onPress={() => router.push(`/destination/${item.id}`)}
              // 하트를 누르면 저장하거나 취소하고, 실패하면 토스트로 알립니다.
              onToggleWish={() =>
                toggleWish(item, {
                  onError: (error) => toast.error(toErrorMessage(error, '저장하지 못했습니다.')),
                })
              }
            />
          );
        }}
      />
    </View>
  );
};

/** 실존 유적 탭입니다. */
export const RealWorldPage = () => <WorldPage realm="real" />;
/** 환상 세계 탭입니다. */
export const FantasyWorldPage = () => <WorldPage realm="fantasy" />;
