import { useLocalSearchParams, useRouter } from 'expo-router';
import { View } from 'tamagui';
import { usePlace } from '@/entities/place';
import { PlaceForm } from '@/features/place-editor';

import { Header, LoadingView, QueryErrorView } from '@/shared/ui';

/** 장소 고치기 화면. 저장된 장소를 폼의 처음 값으로 넘깁니다. */
export const PlaceEditPage = () => {
  const router = useRouter();
  // 주소의 [id] 자리 값을 꺼냅니다(expo-router).
  const { id } = useLocalSearchParams<{ id: string }>();
  const place = usePlace(id);
  return (
    <View flex={1} backgroundColor="surface">
      <Header title="장소 수정" />
      {/* 장소를 불러온 뒤에 폼을 보여 줍니다. 폼의 처음 값은 저장된 장소입니다. */}
      {place.data ? (
        <PlaceForm
          // placeId를 넘기면 새로 만들지 않고 이 장소를 고칩니다.
          placeId={id}
          // 저장된 값을 폼의 처음 값으로 채웁니다.
          initial={{
            name: place.data.name,
            kind: place.data.kind,
            address: place.data.address,
            latitude: place.data.latitude,
            longitude: place.data.longitude,
            memo: place.data.memo,
            tags: place.data.tags,
            catalogId: place.data.catalogId,
            wishlisted: place.data.wishlisted,
          }}
          // 링크로 바로 열어 돌아갈 화면이 없으면 장소 화면으로 바꿉니다. 그대로 두면 저장 잠금이 걸린 폼에 남습니다.
          onSaved={() => (router.canGoBack() ? router.back() : router.replace(`/place/${id}`))}
        />
      ) : place.isError ? (
        <QueryErrorView error={place.error} onRetry={() => place.refetch()} />
      ) : (
        <LoadingView />
      )}
    </View>
  );
};
