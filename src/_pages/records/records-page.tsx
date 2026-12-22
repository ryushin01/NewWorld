// 여행 기록 탭. 검색과 실존·환상 분류로 기록을 거릅니다.

import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { View, XStack } from 'tamagui';
import { matchesRecord, RecordRow, useRecords } from '@/entities/record';
import type { PlaceKind } from '@/shared/api';

import {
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

type Filter = PlaceKind | 'all';
const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: '전체' },
  { value: 'real', label: '실존' },
  { value: 'fantasy', label: '환상' },
];

const RowDivider = () => <Divider inset={20} />;

export const RecordsPage = () => {
  const router = useRouter();
  // 모든 장소의 기록을 한 번에 불러옵니다.
  const records = useRecords();
  // 당김과 제목 줄의 새로 고침 버튼이 같은 동작을 씁니다.
  const refresh = useRefresh(records);
  const [filter, setFilter] = useState<Filter>('all');
  const [keyword, setKeyword] = useState('');
  // 검색어·분류·목록 중 하나가 바뀔 때만 다시 거릅니다.
  const data = useMemo(
    () =>
      (records.data ?? []).filter(
        (record) =>
          (filter === 'all' || record.placeKind === filter) && matchesRecord(record, keyword),
      ),
    [filter, keyword, records.data],
  );
  return (
    <View flex={1} backgroundColor="surface">
      {/* 탭 화면이라 뒤로 가기 버튼을 숨깁니다. */}
      <Header title="여행 기록" hideBack right={<RefreshButton {...refresh} />} />
      <View paddingHorizontal={20} paddingBottom={12}>
        <Field
          testID="records-search"
          label="기록 검색"
          placeholder="제목, 장소, 동행, 인상 깊은 곳"
          value={keyword}
          onChangeText={setKeyword}
          // 키보드의 확인 키를 '검색'으로 보여 줍니다.
          returnKeyType="search"
        />
      </View>
      <XStack gap={8} paddingHorizontal={20} paddingBottom={12} accessibilityRole="radiogroup">
        {FILTERS.map((item) => (
          <Chip
            key={item.value}
            label={item.label}
            selected={filter === item.value}
            onPress={() => setFilter(item.value)}
          />
        ))}
      </XStack>
      <Divider />
      {/* 불러오는 중, 처음부터 실패, 정상 세 경우로 나눕니다. 목록은 FlashList로 보이는 줄만 그립니다. */}
      {records.isPending ? (
        <LoadingView />
      ) : records.isError && !records.data ? (
        <QueryErrorView error={records.error} onRetry={() => records.refetch()} />
      ) : (
        <FlashList
          data={data}
          keyExtractor={(record) => record.id}
          // 목록을 아래로 당기면 새로 받습니다.
          onRefresh={refresh.refresh}
          refreshing={records.isRefetching}
          ItemSeparatorComponent={RowDivider}
          // 검색어가 있으면 "검색 결과 없음", 없으면 첫 기록을 권하는 문구를 보여 줍니다.
          ListEmptyComponent={
            <MessageView
              message={
                keyword.trim()
                  ? '검색 결과가 없습니다.'
                  : '아직 기록이 없습니다. 여행지에서 첫 기록을 남겨 보세요.'
              }
            />
          }
          renderItem={({ item }) => (
            <RecordRow record={item} onPress={() => router.push(`/record/${item.id}`)} />
          )}
        />
      )}
    </View>
  );
};
