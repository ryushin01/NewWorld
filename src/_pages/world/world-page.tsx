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
import { AppText, Button, Chip, Field, MessageView } from '@/shared/ui';
import { SyncBanner } from '@/widgets/sync-banner';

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
  const { top } = useSafeAreaInsets();
  const places = usePlaces();
  const toggleWish = useToggleWish();
  const [keyword, setKeyword] = useState('');
  const [group, setGroup] = useState<string | null>(null);
  const [lore, setLore] = useState<Lore | null>(null);
  const [nearby, setNearby] = useState(false);
  const { position, request } = usePosition();
  const copy = COPY[realm];
  const groups = realm === 'real' ? REAL_GROUPS : FANTASY_GROUPS;

  const saved = useMemo(() => savedByCatalogId(places.data ?? []), [places.data]);
  const all = useMemo(() => searchDestinations('', realm), [realm]);
  // 자정이 지나면 새 날짜가 되어 오늘의 여행지도 바뀝니다.
  const date = useToday();
  const today = useMemo(() => pickDaily(DESTINATIONS, realm, date), [realm, date]);
  const visitedCount = all.filter((item) => (saved.get(item.id)?.recordCount ?? 0) > 0).length;
  // useDeferredValue: 입력 칸은 친 글자를 바로 보여 주고, 무거운 목록 계산은 급한 일이 끝난 뒤 따라옵니다.
  const deferredKeyword = useDeferredValue(keyword);
  const data = useMemo(() => {
    const found = searchDestinations(deferredKeyword, realm).filter(
      (item) => (!group || item.group === group) && (!lore || item.lore === lore),
    );
    if (!nearby || !position) return found;
    // toSorted는 원래 배열을 건드리지 않고 정렬한 새 배열을 줍니다.
    return found.toSorted((a, b) => distanceKm(position, a) - distanceKm(position, b));
  }, [deferredKeyword, group, lore, nearby, position, realm]);

  const toggleNearby = async () => {
    if (nearby) {
      setNearby(false);
      return;
    }
    if (position || (await request())) setNearby(true);
    else toast.warning('가까운 순으로 보려면 위치 권한을 허용해 주세요.');
  };

  return (
    <View flex={1} backgroundColor="surface">
      <FlashList
        data={data}
        keyExtractor={(item) => item.id}
        // 키보드가 열린 채로 칩을 눌러도 키보드만 닫히지 않고 누름이 먹힙니다.
        keyboardShouldPersistTaps="handled"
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
              <SyncBanner />
            </XStack>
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
              accessibilityRole="radiogroup"
              accessibilityLabel="분류"
            >
              <Chip
                testID={`world-lore-all-${realm}`}
                label="모든 이야기"
                selected={lore === null}
                onPress={() => setLore(null)}
              />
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
          const place = saved.get(item.id);
          return (
            <DestinationCard
              destination={item}
              wishlisted={place?.wishlisted ?? false}
              visited={(place?.recordCount ?? 0) > 0}
              distance={nearby && position ? formatDistance(distanceKm(position, item)) : undefined}
              onPress={() => router.push(`/destination/${item.id}`)}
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

export const RealWorldPage = () => <WorldPage realm="real" />;
export const FantasyWorldPage = () => <WorldPage realm="fantasy" />;
