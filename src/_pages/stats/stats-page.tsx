import { useMemo, useState } from 'react';
import { ScrollView } from 'react-native';
import { View, XStack, YStack } from 'tamagui';
import { DESTINATIONS } from '@/entities/destination';
import { usePlaces } from '@/entities/place';
import { computeStats, recordYears, useRecords, type RecordStats } from '@/entities/record';
import { formatPrice } from '@/shared/lib';
import {
  AppText,
  Chip,
  Divider,
  Header,
  LoadingView,
  MessageView,
  pullToRefresh,
  QueryErrorView,
  RefreshButton,
  useRefresh,
} from '@/shared/ui';
import { MonthlyChart } from './monthly-chart';

const Stat = ({ label, value, testID }: { label: string; value: string; testID?: string }) => (
  <YStack flex={1} gap={2} accessible accessibilityLabel={`${label} ${value}`}>
    <AppText testID={testID} size="headline">
      {value}
    </AppText>
    <AppText size="caption" tone="muted">
      {label}
    </AppText>
  </YStack>
);

/** 상위 항목(장소·동행) 순위 목록입니다. 항목이 없으면 그리지 않습니다. */
const Ranking = ({ title, items }: { title: string; items: RecordStats['places'] }) =>
  items.length === 0 ? null : (
    <YStack gap={8}>
      <AppText size="row" tone="ink" bold accessibilityRole="header">
        {title}
      </AppText>
      {items.map((item, index) => (
        <YStack key={item.label}>
          {index > 0 ? <Divider /> : null}
          <XStack
            paddingVertical={10}
            gap={12}
            accessible
            accessibilityLabel={`${index + 1}위 ${item.label}, ${item.count}건`}
          >
            <AppText width={20} tone="muted">
              {index + 1}
            </AppText>
            <AppText flex={1} numberOfLines={1}>
              {item.label}
            </AppText>
            <AppText bold>{item.count}건</AppText>
          </XStack>
        </YStack>
      ))}
    </YStack>
  );

export const StatsPage = () => {
  const records = useRecords();
  // 기록이 있는 연도들이 연도 칩이 됩니다.
  const years = useMemo(() => recordYears(records.data ?? []), [records.data]);
  // 처음에는 올해를 고릅니다. 함수를 넘기면 첫 렌더에서만 계산합니다.
  const [year, setYear] = useState(() => new Date().getFullYear());
  // 고른 연도의 기록으로 횟수·월별·순위·평균을 계산합니다.
  const stats = useMemo(() => computeStats(records.data ?? [], year), [records.data, year]);
  const places = usePlaces();
  // 기록과 도감 수집률(장소)을 함께 다시 불러옵니다.
  const refresh = useRefresh(records, places);
  // 도감 수집률. 기록이 있는 카탈로그 여행지를 셉니다.
  const collection = useMemo(() => {
    const visited = new Set(
      (places.data ?? []).filter((place) => place.recordCount > 0).map((place) => place.catalogId),
    );
    // 실존·환상별로 "다녀온 수/전체 수" 글자를 만듭니다.
    const count = (realm: 'real' | 'fantasy') => {
      const all = DESTINATIONS.filter((item) => item.realm === realm);
      return `${all.filter((item) => visited.has(item.id)).length}/${all.length}`;
    };
    return { real: count('real'), fantasy: count('fantasy') };
  }, [places.data]);

  return (
    <View flex={1} backgroundColor="surface">
      <Header title="통계" right={<RefreshButton {...refresh} />} />
      {/* 불러오는 중, 처음부터 실패, 정상 세 경우로 나눕니다. */}
      {records.isPending ? (
        <LoadingView />
      ) : records.isError && !records.data ? (
        <QueryErrorView error={records.error} onRetry={() => records.refetch()} />
      ) : (
        <ScrollView
          contentContainerStyle={{ padding: 20, gap: 28, paddingBottom: 40 }}
          // 아래로 당기면 새로 받습니다.
          refreshControl={pullToRefresh(refresh)}
        >
          {/* 도감 수집률 두 칸입니다. */}
          <XStack gap={12}>
            <Stat testID="stats-collection-real" label="실존 유적 도감" value={collection.real} />
            <Stat label="환상 세계 도감" value={collection.fantasy} />
          </XStack>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <XStack gap={8} accessibilityRole="radiogroup" accessibilityLabel="연도">
              {years.map((item) => (
                <Chip
                  key={item}
                  testID={`stats-year-${item}`}
                  label={`${item}년`}
                  selected={year === item}
                  onPress={() => setYear(item)}
                />
              ))}
            </XStack>
          </ScrollView>
          {/* 고른 연도에 기록이 없으면 안내만 보여 줍니다. */}
          {stats.total === 0 ? (
            <MessageView message={`${year}년에는 기록이 없습니다.`} />
          ) : (
            <>
              <XStack gap={12}>
                <Stat testID="stats-real" label="유적 여행" value={`${stats.real}회`} />
                <Stat label="상상 여행" value={`${stats.fantasy}회`} />
                <Stat label="사진" value={`${stats.photos}장`} />
              </XStack>
              <YStack gap={12}>
                <AppText size="row" tone="ink" bold accessibilityRole="header">
                  월별 기록
                </AppText>
                <MonthlyChart monthly={stats.monthly} />
              </YStack>
              <Ranking title="자주 간 장소" items={stats.places} />
              <Ranking title="자주 함께한 사람" items={stats.members} />
              {/* 별점이나 비용 기록이 하나라도 있을 때만 평균 줄을 보여 줍니다. */}
              {stats.averageRating !== null || stats.averageCost !== null ? (
                <XStack gap={12}>
                  {stats.averageRating !== null ? (
                    <Stat label="평균 감동 별점" value={`${stats.averageRating.toFixed(1)}점`} />
                  ) : null}
                  {stats.averageCost !== null ? (
                    <Stat
                      label="유적 여행 평균 비용(원화 기록)"
                      value={formatPrice(Math.round(stats.averageCost))}
                    />
                  ) : null}
                </XStack>
              ) : null}
            </>
          )}
        </ScrollView>
      )}
    </View>
  );
};
