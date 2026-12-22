// 내 여정 목록 화면입니다.

import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import { View } from 'tamagui';
import { TripRow, useTrips } from '@/entities/trip';

import {
  BottomCta,
  Divider,
  Header,
  LoadingView,
  MessageView,
  QueryErrorView,
  RefreshButton,
  useRefresh,
} from '@/shared/ui';

/**
 * 목록 사이 구분선. 컴포넌트를 파일 맨 위에 한 번만 만들어 둡니다. `ItemSeparatorComponent={() => …}`처럼
 * 렌더 안에서 만들면 렌더마다 다른 컴포넌트가 되어 구분선이 매번 새로 마운트됩니다.
 */
const RowDivider = () => <Divider inset={58} />;

export const TripsPage = () => {
  const router = useRouter();
  // 내 여정 목록입니다.
  const trips = useTrips();
  // 당김과 제목 줄의 새로 고침 버튼이 같은 동작을 씁니다.
  const refresh = useRefresh(trips);
  return (
    <View flex={1} backgroundColor="surface">
      <Header title="내 여정" right={<RefreshButton {...refresh} />} />
      {/* 처음 불러오는 중 → 돌림표, 실패했고 보여 줄 데이터도 없음 → 다시 시도, 그 밖 → 목록 순서로 고릅니다. */}
      {trips.isPending ? (
        <LoadingView />
      ) : trips.isError && !trips.data ? (
        <QueryErrorView error={trips.error} onRetry={() => trips.refetch()} />
      ) : (
        // FlashList는 화면 밖 줄을 재사용하는 빠른 목록입니다(Shopify).
        <FlashList
          data={trips.data ?? []}
          keyExtractor={(trip) => trip.id}
          // 목록을 아래로 당기면 새로 받습니다.
          onRefresh={refresh.refresh}
          refreshing={refresh.refreshing}
          ItemSeparatorComponent={RowDivider}
          // 목록이 비었을 때 코스·새 여정을 권하는 안내입니다.
          ListEmptyComponent={
            <MessageView message="아직 여정이 없습니다. 코스에서 시작하거나 새로 만들어 보세요." />
          }
          renderItem={({ item }) => (
            <TripRow trip={item} onPress={() => router.push(`/trip/${item.id}`)} />
          )}
        />
      )}
      {/* 화면 아래에 붙은 "새 여정" 버튼입니다. */}
      <BottomCta testID="trip-new" label="새 여정" onPress={() => router.push('/trip/new')} />
    </View>
  );
};
