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
} from '@/shared/ui';

type Filter = PlaceKind | 'all' | 'wish';
const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: '전체' },
  { value: 'wish', label: '가고 싶어요' },
  { value: 'real', label: '실존 유적' },
  { value: 'fantasy', label: '환상 세계' },
];

const RowDivider = () => <Divider inset={58} />;

export const PlacesPage = () => {
  const router = useRouter();
  const places = usePlaces();
  const [filter, setFilter] = useState<Filter>('all');
  const [keyword, setKeyword] = useState('');
  const [tag, setTag] = useState<string | null>(null);
  const listed = useMemo(() => (places.data ?? []).filter(isListedPlace), [places.data]);
  const tags = useMemo(() => [...new Set(listed.flatMap((place) => place.tags))], [listed]);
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
      <Header title="내 여행지" />
      <View paddingHorizontal={20} paddingBottom={12}>
        <Field
          testID="places-search"
          label="장소 검색"
          placeholder="이름, 주소, 메모"
          value={keyword}
          onChangeText={setKeyword}
          returnKeyType="search"
        />
      </View>
      <XStack
        gap={8}
        flexWrap="wrap"
        paddingHorizontal={20}
        paddingBottom={12}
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
                onPress={() => setTag(tag === item ? null : item)}
              />
            ))}
          </XStack>
        </ScrollView>
      ) : null}
      <Divider />
      {places.isPending ? (
        <LoadingView />
      ) : places.isError && !places.data ? (
        <QueryErrorView error={places.error} onRetry={() => places.refetch()} />
      ) : (
        <FlashList
          data={data}
          keyExtractor={(place) => place.id}
          onRefresh={() => places.refetch()}
          refreshing={places.isRefetching}
          ItemSeparatorComponent={RowDivider}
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
