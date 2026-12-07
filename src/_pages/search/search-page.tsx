// 검색 화면. 기기 안의 여행지 도감·내 장소와, 서버의 새 장소 검색 결과를 한 목록에 보여 줍니다.

import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import { useDeferredValue, useMemo, useState, type ReactNode } from 'react';
import { KeyboardStickyView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Input, View, XStack, YStack } from 'tamagui';
import { searchDestinations } from '@/entities/destination';
import { KindIcon, usePlaces } from '@/entities/place';
import { usePlaceSearch } from '@/features/place-search';
import { backend, type SearchResult } from '@/shared/api';
import { matchesSearch } from '@/shared/lib';
import {
  AppIcon,
  AppText,
  Divider,
  ListRow,
  Touchable,
  ArrowLeft,
  Map,
  MapPin,
  XCircle,
  webOnly,
  QueryErrorView,
} from '@/shared/ui';

const RowDivider = () => <Divider inset={58} />;

/** 목록 안의 구역 제목(여행지 도감, 내 장소, 새 장소로 추가). 같은 모양이 세 번 나와 하나로 묶었습니다. */
const SectionLabel = ({ children }: { children: ReactNode }) => (
  <AppText
    size="caption"
    tone="muted"
    bold
    paddingHorizontal={20}
    paddingTop={16}
    paddingBottom={4}
    accessibilityRole="header"
  >
    {children}
  </AppText>
);

export const SearchPage = () => {
  const router = useRouter();
  const { top, bottom } = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const search = usePlaceSearch(query);
  const places = usePlaces();

  const keyword = query.trim();
  // 기기 안 검색은 한 박자 늦게 따라와도 되어 입력 칸이 먼저 반응합니다. 서버 검색은 이미 300ms 디바운스를 합니다.
  const deferredKeyword = useDeferredValue(keyword);
  const myPlaces = useMemo(
    () =>
      deferredKeyword
        ? (places.data ?? []).filter(
            (place) =>
              matchesSearch(place.name, deferredKeyword) ||
              place.address.includes(deferredKeyword) ||
              place.tags.some((tag) => tag.includes(deferredKeyword)),
          )
        : (places.data ?? []).slice(0, 5),
    [deferredKeyword, places.data],
  );

  const catalog = useMemo(
    () => (deferredKeyword ? searchDestinations(deferredKeyword).slice(0, 8) : []),
    [deferredKeyword],
  );
  // 카탈로그 여행지에서 온 장소는 도감에 이미 나오므로 직접 만든 장소만 남깁니다.
  const customPlaces = myPlaces.filter((place) => !place.catalogId);
  // 도감과 내 장소는 기기에서 바로 찾으므로, 서버 검색을 기다리는 동안에도 가리지 않습니다.
  // 입력을 멈추기 전(디바운스)에는 서버 결과가 지난 검색어 것이므로 찾는 중으로 봅니다.
  const searching =
    !!keyword &&
    (search.term !== keyword || search.isFetching || (search.isPending && !search.isError));
  const remoteResults = keyword && !searching ? (search.data ?? []) : [];
  const remoteFailed = !!keyword && !searching && search.isError;
  const hasLocal = customPlaces.length > 0 || catalog.length > 0;

  const select = (result: SearchResult) => {
    const params = new URLSearchParams({
      lat: String(result.latitude),
      lng: String(result.longitude),
      name: result.name,
      address: result.address,
    });
    router.push(`/place/new?${params}`);
  };

  return (
    <View flex={1} backgroundColor="surface">
      <View paddingTop={top} boxShadow="0 4px 8px #0000000f" backgroundColor="surface" zIndex={1}>
        <XStack height={60} alignItems="center" paddingHorizontal={8}>
          <Touchable
            onPress={() => router.back()}
            accessibilityLabel="뒤로 가기"
            alignItems="center"
            justifyContent="center"
          >
            <AppIcon icon={ArrowLeft} size={24} color="ink" strokeWidth={1.75} />
          </Touchable>
          <View width={10} height={10} backgroundColor="brand" marginHorizontal={8} />
          <Input
            testID="search-input"
            flex={1}
            borderWidth={0}
            backgroundColor="transparent"
            paddingHorizontal={0}
            // 화면이 열리면 바로 입력 칸에 초점을 줍니다.
            autoFocusNative
            value={query}
            onChangeText={setQuery}
            placeholder="유적지, 도시, 전설의 땅 이름"
            placeholderTextColor="muted"
            accessibilityLabel="유적지, 도시, 전설의 땅 이름"
            {...webOnly({ 'aria-label': '유적지, 도시, 전설의 땅 이름' })}
            returnKeyType="search"
            fontSize={16}
            color="text"
            height={44}
          />
          {query ? (
            <Touchable
              onPress={() => setQuery('')}
              accessibilityLabel="검색어 지우기"
              alignItems="center"
              justifyContent="center"
            >
              <AppIcon icon={XCircle} size={18} color="muted" strokeWidth={1.75} />
            </Touchable>
          ) : null}
        </XStack>
      </View>
      <YStack flex={1}>
        {remoteFailed && !hasLocal ? (
          <QueryErrorView
            error={search.error}
            onRetry={() => search.refetch()}
            fallback="검색하지 못했습니다."
          />
        ) : (
          <FlashList
            keyboardShouldPersistTaps="handled"
            data={remoteResults}
            keyExtractor={(item) => item.id}
            ItemSeparatorComponent={RowDivider}
            ListHeaderComponent={
              hasLocal || searching || remoteFailed || remoteResults.length > 0 ? (
                <YStack paddingBottom={8}>
                  {catalog.length > 0 ? <SectionLabel>여행지 도감</SectionLabel> : null}
                  {catalog.map((item) => (
                    <ListRow
                      key={item.id}
                      testID={`search-destination-${item.id}`}
                      title={item.name}
                      subtitle={item.location}
                      icon={<KindIcon kind={item.realm} />}
                      onPress={() => router.push(`/destination/${item.id}`)}
                    />
                  ))}
                  {customPlaces.length > 0 ? <SectionLabel>내 장소</SectionLabel> : null}
                  {customPlaces.map((place) => (
                    <ListRow
                      key={place.id}
                      title={place.name}
                      subtitle={place.address}
                      icon={<KindIcon kind={place.kind} />}
                      onPress={() => router.push(`/place/${place.id}`)}
                    />
                  ))}
                  {remoteFailed ? (
                    <AppText
                      size="caption"
                      tone="muted"
                      paddingHorizontal={20}
                      paddingTop={12}
                      accessibilityLiveRegion="polite"
                    >
                      새 장소를 검색하지 못했습니다. 연결을 확인하거나 지도에서 설정해 주세요.
                    </AppText>
                  ) : null}
                  {searching ? (
                    <AppText
                      testID="search-remote-loading"
                      size="caption"
                      tone="muted"
                      paddingHorizontal={20}
                      paddingTop={12}
                      accessibilityLiveRegion="polite"
                    >
                      새 장소를 찾는 중입니다.
                    </AppText>
                  ) : null}
                  {remoteResults.length > 0 ? <SectionLabel>새 장소로 추가</SectionLabel> : null}
                </YStack>
              ) : null
            }
            ListEmptyComponent={
              keyword && !searching && !remoteFailed && !hasLocal ? (
                <AppText
                  tone="muted"
                  textAlign="center"
                  padding={32}
                  accessibilityLiveRegion="polite"
                >
                  검색 결과가 없습니다. 지도에서 직접 위치를 설정해 보세요.
                </AppText>
              ) : null
            }
            renderItem={({ item }) => (
              <ListRow
                testID={`search-result-${item.id}`}
                title={item.name}
                subtitle={item.address}
                icon={<AppIcon icon={MapPin} size={22} color="muted" strokeWidth={1.5} />}
                onPress={() => select(item)}
              />
            )}
          />
        )}
      </YStack>
      {/* OpenStreetMap 데이터를 쓰므로 저작자 표시를 늘 보여 줍니다. */}
      <AppText size="caption" tone="muted" textAlign="center" paddingBottom={4}>
        {backend.mode === 'demo'
          ? '데이터 © OpenStreetMap 기여자'
          : '해외 지명은 영어로 검색하세요 · 데이터 © OpenStreetMap 기여자'}
      </AppText>
      <KeyboardStickyView offset={{ closed: 0, opened: bottom }}>
        <Touchable
          testID="pick-on-map"
          onPress={() => router.push('/map-pick')}
          accessibilityLabel="지도에서 설정"
          borderTopWidth={1}
          borderTopColor="line"
          backgroundColor="surface"
          paddingBottom={bottom}
        >
          <XStack height={56} alignItems="center" justifyContent="center" gap={8}>
            <AppIcon icon={Map} size={20} color="ink" strokeWidth={1.5} />
            <AppText tone="ink">지도에서 설정</AppText>
          </XStack>
        </Touchable>
      </KeyboardStickyView>
    </View>
  );
};
