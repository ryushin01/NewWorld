// 내 여행지 목록. 검색·분류·태그로 거릅니다.

import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView } from 'react-native';
import { View, XStack } from 'tamagui';
import { isListedPlace, PlaceRow, usePlaces } from '@/entities/place';
import type { PlaceKind } from '@/shared/api';

import {
  BottomCta,
  Chip,
  Divider,
  Field,
  Header,
  LoadingView,
  MessageView,
  QueryErrorView,
  RefreshButton,
  useRefresh,
} from '@/shared/ui';

type Filter = PlaceKind | 'all' | 'wish';
const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: '전체' },
  { value: 'wish', label: '가고 싶어요' },
  { value: 'real', label: '실존 유적' },
  { value: 'fantasy', label: '환상 세계' },
];

/** 목록 줄 사이의 구분선입니다. 아이콘 폭만큼 안쪽에서 시작합니다. */
const RowDivider = () => <Divider inset={58} />;

export const PlacesPage = () => {
  const router = useRouter();
  const places = usePlaces();
  // 당김과 제목 줄의 새로 고침 버튼이 같은 동작을 씁니다.
  const refresh = useRefresh(places);
  const [filter, setFilter] = useState<Filter>('all');
  const [keyword, setKeyword] = useState('');
  const [tag, setTag] = useState<string | null>(null);
  // isListedPlace 기준으로 목록에 보일 장소만 남깁니다.
  const listed = useMemo(() => (places.data ?? []).filter(isListedPlace), [places.data]);
  const tags = useMemo(() => [...new Set(listed.flatMap((place) => place.tags))], [listed]);
  // "가고 싶어요"·종류 필터, 태그, 검색어(이름·주소·메모)를 모두 만족하는 장소만 남깁니다.
  const data = useMemo(() => {
    const term = keyword.trim();
    return listed.filter(
      (place) =>
        (filter === 'all' || (filter === 'wish' ? place.wishlisted : place.kind === filter)) &&
        (!tag || place.tags.includes(tag)) &&
        (!term ||
          place.name.includes(term) ||
          place.address.includes(term) ||
          place.memo.includes(term)),
    );
  }, [filter, keyword, listed, tag]);

  return (
    <View flex={1} backgroundColor="surface">
      <Header title="내 여행지" right={<RefreshButton {...refresh} />} />
      <View paddingHorizontal={20} paddingBottom={12}>
        <Field
          testID="places-search"
          label="장소 검색"
          placeholder="이름, 주소, 메모"
          value={keyword}
          onChangeText={setKeyword}
          // 키보드의 확인 키를 '검색'으로 보여 줍니다.
          returnKeyType="search"
        />
      </View>
      <XStack
        gap={8}
        flexWrap="wrap"
        paddingHorizontal={20}
        paddingBottom={12}
        // 칩 중 하나만 고르는 묶음이라 라디오 그룹으로 알립니다.
        accessibilityRole="radiogroup"
      >
        {FILTERS.map((item) => (
          <Chip
            key={item.value}
            testID={`places-filter-${item.value}`}
            label={item.label}
            selected={filter === item.value}
            onPress={() => setFilter(item.value)}
          />
        ))}
      </XStack>
      {/* 태그가 하나라도 있을 때만 태그 줄을 보여 줍니다. */}
      {tags.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          // 가로 스크롤 줄이 남은 세로 공간을 차지하지 않게 합니다.
          style={{ flexGrow: 0 }}
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 12 }}
        >
          <XStack gap={8} accessibilityRole="radiogroup" accessibilityLabel="태그">
            {tags.map((item) => (
              <Chip
                key={item}
                testID={`places-tag-${item}`}
                label={`#${item}`}
                selected={tag === item}
                // 선택한 태그를 다시 누르면 해제합니다.
                onPress={() => setTag(tag === item ? null : item)}
              />
            ))}
          </XStack>
        </ScrollView>
      ) : null}
      <Divider />
      {/* 불러오는 중, 처음부터 실패, 정상 세 경우로 나눕니다. 목록은 FlashList로 보이는 줄만 그립니다. */}
      {places.isPending ? (
        <LoadingView />
      ) : places.isError && !places.data ? (
        <QueryErrorView error={places.error} onRetry={() => places.refetch()} />
      ) : (
        <FlashList
          data={data}
          keyExtractor={(place) => place.id}
          // 아래로 당겨 새로고침합니다.
          onRefresh={refresh.refresh}
          refreshing={places.isRefetching}
          ItemSeparatorComponent={RowDivider}
          // 목록이 비었을 때, 검색·태그 조건이 있으면 그에 맞는 문구를 보여 줍니다.
          ListEmptyComponent={
            <MessageView
              message={
                keyword.trim() || tag
                  ? '조건에 맞는 장소가 없습니다.'
                  : '가고 싶은 여행지에 하트를 눌러 보세요.'
              }
            />
          }
          renderItem={({ item }) => (
            <PlaceRow place={item} onPress={() => router.push(`/place/${item.id}`)} />
          )}
        />
      )}
      <BottomCta testID="places-add" label="장소 추가" onPress={() => router.push('/search')} />
    </View>
  );
};
