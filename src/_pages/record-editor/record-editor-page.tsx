// 기록 쓰기·고치기 화면. 주소 매개변수(catalogId 또는 placeId)에 따라 알맞은 폼을 고릅니다.

import { useLocalSearchParams, useRouter } from 'expo-router';
import { View } from 'tamagui';
import { findDestination } from '@/entities/destination';
import { usePlace } from '@/entities/place';
import { useRecord } from '@/entities/record';
import { useEnsureCatalogPlace } from '@/features/destination-save';
import { RecordForm } from '@/features/record-editor';

import { Header, LoadingView, MessageView, QueryErrorView } from '@/shared/ui';

/** 카탈로그 여행지의 첫 기록. 장소 행은 저장하는 순간 만듭니다(resolvePlaceId). */
const CatalogRecordNew = ({ catalogId }: { catalogId: string }) => {
  const router = useRouter();
  const destination = findDestination(catalogId);
  const ensurePlace = useEnsureCatalogPlace();
  if (!destination) {
    return (
      <View flex={1} backgroundColor="surface">
        <Header title="새 기록" />
        <MessageView message="여행지를 찾을 수 없습니다." />
      </View>
    );
  }
  return (
    <View flex={1} backgroundColor="surface">
      <Header title={`${destination.name} 기록`} />
      <RecordForm
        resolvePlaceId={() => ensurePlace(destination)}
        kind={destination.realm}
        coordinate={destination}
        onSaved={(record) => router.replace(`/record/${record.id}`)}
      />
    </View>
  );
};

/** 직접 만든 장소의 기록. 장소를 불러온 뒤 폼을 보여 줍니다. */
const PlaceRecordNew = ({ placeId }: { placeId: string }) => {
  const router = useRouter();
  const place = usePlace(placeId);
  return (
    <View flex={1} backgroundColor="surface">
      <Header title={place.data ? `${place.data.name} 기록` : '새 기록'} />
      {place.data ? (
        <RecordForm
          placeId={placeId}
          kind={place.data.kind}
          coordinate={place.data}
          onSaved={(record) => router.replace(`/record/${record.id}`)}
        />
      ) : place.isError ? (
        <QueryErrorView error={place.error} onRetry={() => place.refetch()} />
      ) : (
        <LoadingView />
      )}
    </View>
  );
};

export const RecordNewPage = () => {
  const { placeId, catalogId } = useLocalSearchParams<{ placeId?: string; catalogId?: string }>();
  return catalogId ? (
    <CatalogRecordNew catalogId={catalogId} />
  ) : (
    <PlaceRecordNew placeId={placeId ?? ''} />
  );
};

export const RecordEditPage = () => {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const record = useRecord(id);
  // 기록을 받은 뒤에야 장소 id를 알 수 있어, 그때까지 장소 쿼리를 멈춰 둡니다(의존 쿼리).
  const place = usePlace(record.data?.placeId ?? '', { enabled: !!record.data });
  return (
    <View flex={1} backgroundColor="surface">
      <Header title="기록 수정" />
      {record.data ? (
        <RecordForm
          placeId={record.data.placeId}
          kind={record.data.placeKind}
          record={record.data}
          coordinate={place.data}
          onSaved={() => router.back()}
        />
      ) : record.isError ? (
        <QueryErrorView error={record.error} onRetry={() => record.refetch()} />
      ) : (
        <LoadingView />
      )}
    </View>
  );
};
