import { useLocalSearchParams, useRouter } from 'expo-router';
import { View } from 'tamagui';
import { PlaceForm } from '@/features/place-editor';
import { Header, MessageView } from '@/shared/ui';

/** 새 장소 화면. 검색 결과나 지도에서 고른 좌표를 주소 매개변수로 받습니다. */
export const PlaceNewPage = () => {
  const router = useRouter();
  const params = useLocalSearchParams<{
    lat?: string;
    lng?: string;
    name?: string;
    address?: string;
  }>();
  // 주소 매개변수는 늘 문자열이라 숫자로 바꾸고, 숫자가 아니면 폼 대신 안내를 보여 줍니다.
  const latitude = Number(params.lat);
  const longitude = Number(params.lng);
  const valid = Number.isFinite(latitude) && Number.isFinite(longitude);

  return (
    <View flex={1} backgroundColor="surface">
      <Header title="새 장소" />
      {valid ? (
        <PlaceForm
          initial={{
            name: params.name ?? '',
            kind: 'real',
            address: params.address ?? '',
            latitude,
            longitude,
            memo: '',
            tags: [],
            catalogId: null,
            wishlisted: false,
          }}
          onSaved={(place) => router.replace(`/place/${place.id}`)}
        />
      ) : (
        <MessageView
          message="위치 정보가 없습니다. 검색하거나 지도에서 위치를 골라 주세요."
          actionLabel="지도에서 설정"
          onAction={() => router.replace('/map-pick')}
        />
      )}
    </View>
  );
};
