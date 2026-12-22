// 직접 만든 장소의 상세 화면입니다. 카탈로그 여행지는 여행지 상세로 보냅니다.

import * as Clipboard from 'expo-clipboard';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { Alert, ScrollView, Share } from 'react-native';
import { toast } from 'sonner-native';
import { View, XStack, YStack } from 'tamagui';
import { KIND_META, KindBadge, useDeletePlace, usePlace } from '@/entities/place';
import { RecordRow, useRecords } from '@/entities/record';
import { formatCoordinate, openInMaps, toErrorMessage } from '@/shared/lib';
import {
  ActionButton,
  AppIcon,
  AppText,
  BottomCta,
  Button,
  Divider,
  Header,
  HeaderTextButton,
  LoadingView,
  Tag,
  Copy,
  ExternalLink,
  MapPin,
  Share2,
  QueryErrorView,
  pullToRefresh,
  RefreshButton,
  useRefresh,
} from '@/shared/ui';
import { MiniMap } from '@/widgets/place-map';

export const PlaceDetailPage = () => {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const place = usePlace(id);
  // 이 장소에 남긴 기록 목록입니다.
  const records = useRecords(id);
  // 장소 정보와 이 장소의 기록을 함께 다시 불러옵니다.
  const refresh = useRefresh(place, records);
  const remove = useDeletePlace();

  // 장소를 아직 못 불러왔으면 오류나 로딩 화면을 먼저 보여 줍니다.
  if (!place.data) {
    return (
      <View flex={1} backgroundColor="surface">
        <Header title="장소" />
        {place.isError ? (
          <QueryErrorView error={place.error} onRetry={() => place.refetch()} />
        ) : (
          <LoadingView />
        )}
      </View>
    );
  }

  const data = place.data;
  // 수록된 여행지는 도감 상세가 정보와 기록을 함께 보여 줍니다.
  if (data.catalogId) return <Redirect href={`/destination/${data.catalogId}`} />;
  const coordinate = { latitude: data.latitude, longitude: data.longitude };

  const confirmDelete = () => {
    Alert.alert(
      '장소 삭제',
      `'${data.name}'과(와) 기록 ${data.recordCount}건, 첨부 사진이 모두 삭제됩니다.`,
      [
        { text: '취소', style: 'cancel' },
        {
          text: '삭제',
          // destructive는 iOS에서 빨간 글씨로 보여, 되돌릴 수 없는 버튼임을 알립니다.
          style: 'destructive',
          onPress: () =>
            remove.mutate(id, {
              onSuccess: () => {
                toast.success('장소를 삭제했습니다.');
                // 지운 장소의 화면들을 쌓인 기록에서 걷어 내고 첫 화면으로 돌아갑니다.
                router.dismissTo('/');
              },
              onError: (error) => toast.error(toErrorMessage(error, '삭제하지 못했습니다.')),
            }),
        },
      ],
    );
  };

  return (
    <View flex={1} backgroundColor="surface">
      <Header
        // 헤더 제목은 장소 종류(실존·환상)의 이름입니다.
        title={KIND_META[data.kind].label}
        right={
          <XStack alignItems="center">
            <HeaderTextButton label="편집" onPress={() => router.push(`/place/${id}/edit`)} />
            <RefreshButton {...refresh} />
          </XStack>
        }
      />
      <ScrollView
        contentContainerStyle={{ paddingBottom: 32 }}
        // 아래로 당기면 새로 받습니다.
        refreshControl={pullToRefresh(refresh)}
      >
        {/* 지도를 하나의 요소로 묶고, 스크린리더에는 레이블로 위치를 알려 줍니다. */}
        <View height={180} accessible accessibilityLabel={`${data.name} 위치 지도`}>
          <MiniMap coordinate={coordinate} kind={data.kind} delta={0.03} />
        </View>
        <YStack padding={20} gap={10}>
          <KindBadge kind={data.kind} />
          <AppText size="headline" accessibilityRole="header" testID="place-title">
            {data.name}
          </AppText>
          <XStack gap={6}>
            <AppIcon icon={MapPin} size={18} color="muted" strokeWidth={1.75} />
            <YStack flex={1}>
              <AppText>{data.address || '주소 없음'}</AppText>
              <AppText size="caption" tone="muted">
                위도·경도 {formatCoordinate(data.latitude, data.longitude)}
              </AppText>
            </YStack>
          </XStack>
          {/* 태그가 있을 때만 보여 줍니다. */}
          {data.tags.length > 0 ? (
            <XStack gap={6} flexWrap="wrap">
              {data.tags.map((tag) => (
                <Tag key={tag} label={tag} />
              ))}
            </XStack>
          ) : null}
          {data.memo ? <AppText>{data.memo}</AppText> : null}
        </YStack>
        <XStack paddingHorizontal={20} paddingBottom={12}>
          <ActionButton
            label="지도 앱"
            icon={ExternalLink}
            onPress={() =>
              openInMaps(data).then((opened) => opened || toast.error('지도 앱을 열지 못했습니다.'))
            }
          />
          <ActionButton
            label="주소 복사"
            icon={Copy}
            // 주소가 없으면 좌표를 복사합니다.
            onPress={async () => {
              await Clipboard.setStringAsync(
                data.address || formatCoordinate(data.latitude, data.longitude),
              );
              toast.success('복사했습니다.');
            }}
          />
          <ActionButton
            label="공유"
            icon={Share2}
            onPress={() =>
              // 시스템 공유 시트를 엽니다.
              Share.share({
                message: `${data.name}\n${data.address}\n${formatCoordinate(data.latitude, data.longitude)}`,
              })
            }
          />
        </XStack>
        <View height={8} backgroundColor="surfaceMuted" />
        {/* 기록을 불러오기 전에는 장소에 저장된 기록 수를 먼저 보여 줍니다. */}
        <AppText size="title" padding={20} paddingBottom={6} accessibilityRole="header">
          기록 {records.data?.length ?? data.recordCount}건
        </AppText>
        {/* 기록 목록은 불러오는 중, 있음, 없음 세 경우로 나눕니다. */}
        {records.isPending ? (
          <View height={120}>
            <LoadingView />
          </View>
        ) : records.data?.length ? (
          records.data.map((record, index) => (
            <View key={record.id}>
              {index > 0 ? <Divider inset={20} /> : null}
              <RecordRow record={record} onPress={() => router.push(`/record/${record.id}`)} />
            </View>
          ))
        ) : (
          <AppText tone="muted" textAlign="center" padding={24}>
            아직 기록이 없습니다.
          </AppText>
        )}
        <View padding={20} paddingTop={32}>
          <Button
            testID="place-delete"
            variant="danger"
            label="장소 삭제"
            loading={remove.isPending}
            onPress={confirmDelete}
          />
        </View>
      </ScrollView>
      <BottomCta
        testID="place-add-record"
        label="기록 추가"
        onPress={() => router.push(`/record/new?placeId=${id}`)}
      />
    </View>
  );
};
