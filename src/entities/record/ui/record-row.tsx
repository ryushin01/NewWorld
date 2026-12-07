import { Image } from 'expo-image';
import { View, XStack, YStack } from 'tamagui';
import type { TripRecord } from '@/shared/api';
import { formatDate } from '@/shared/lib';
import { AppIcon, AppText, Touchable, ChevronRight, Landmark, Sparkles } from '@/shared/ui';

/**
 * 목록에 보여 줄 한 줄 요약. 실존은 볼거리, 환상은 만난 존재·통로를 먼저 보고 없으면 메모를 씁니다.
 * `||`는 왼쪽이 빈 글자면 오른쪽을 씁니다.
 */
const summarize = (record: TripRecord) =>
  record.placeKind === 'real'
    ? record.highlights || record.memo
    : record.encounters || record.gateway || record.memo;

export const RecordRow = ({ record, onPress }: { record: TripRecord; onPress: () => void }) => {
  // 제목이 비어 있으면 장소 이름을 제목으로 씁니다.
  const title = record.title || record.placeName;
  const summary = summarize(record);
  // 첫 사진을 표지로 씁니다. 사진이 없으면 분류 아이콘을 보여 줍니다.
  const cover = record.photos[0];
  return (
    <Touchable
      testID={`record-row-${record.id}`}
      onPress={onPress}
      accessibilityLabel={`${title}, ${record.placeName}, ${formatDate(record.visitedAt)}${summary ? `, ${summary}` : ''}`}
      paddingHorizontal={20}
      paddingVertical={14}
      // 누르는 동안 배경이 옅은 회색으로 바뀝니다(Tamagui의 press 상태 문법).
      backgroundColor="surface press:surfaceMuted"
    >
      <XStack gap={14} alignItems="center">
        <View
          width={56}
          height={56}
          borderRadius={6}
          overflow="hidden"
          backgroundColor="brandSoft"
          alignItems="center"
          justifyContent="center"
        >
          {/* 표지 사진이 있으면 사진, 없으면 분류에 맞는 아이콘을 보여 줍니다. */}
          {cover ? (
            <Image
              // 서명이 매번 바뀌는 주소 대신 경로를 캐시 열쇠로 써 같은 사진을 다시 받지 않습니다.
              source={{ uri: cover.url, cacheKey: cover.path }}
              style={{ width: 56, height: 56 }}
              contentFit="cover"
              accessibilityLabel=""
              accessibilityIgnoresInvertColors
            />
          ) : record.placeKind === 'real' ? (
            <AppIcon icon={Landmark} size={22} color="brandText" strokeWidth={1.75} />
          ) : (
            <AppIcon icon={Sparkles} size={22} color="fantasyText" strokeWidth={1.75} />
          )}
        </View>
        <YStack flex={1} gap={2}>
          <AppText bold numberOfLines={1}>
            {title}
          </AppText>
          <AppText size="caption" tone="muted" numberOfLines={1}>
            {formatDate(record.visitedAt)} · {record.placeName}
          </AppText>
          {/* 요약이 있을 때만 줄을 그립니다. */}
          {summary ? (
            <AppText size="caption" numberOfLines={1}>
              {summary}
            </AppText>
          ) : null}
        </YStack>
        <AppIcon icon={ChevronRight} size={18} color="muted" strokeWidth={1.75} />
      </XStack>
    </Touchable>
  );
};
