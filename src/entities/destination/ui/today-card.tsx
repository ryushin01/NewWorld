import { Image } from 'expo-image';
import { XStack, YStack } from 'tamagui';
import { AppText, Touchable } from '@/shared/ui';
import type { Destination } from '../model/types';

/** 실존·환상 탭 위쪽에 하루 한 곳씩 보여 주는 여행지 카드입니다. */
export const TodayCard = ({
  destination,
  onPress,
}: {
  destination: Destination;
  onPress: () => void;
}) => (
  <Touchable
    testID="today-destination"
    onPress={onPress}
    // 접근 이름은 보이는 글자에서 바로 만듭니다(WCAG 2.5.3, 이름에 보이는 글자 포함). 정보가 모두 화면에 보이므로 따로 라벨을 붙이지 않습니다.
    borderRadius={12}
    borderWidth={1}
    borderColor="line"
    backgroundColor="surfaceMuted"
    padding={12}
  >
    {/* 사진은 왼쪽, 글은 오른쪽에 두고 글이 남는 너비를 씁니다. */}
    <XStack gap={12} alignItems="center">
      <Image
        source={destination.image}
        style={{ width: 64, height: 64, borderRadius: 8 }}
        contentFit="cover"
        accessibilityLabel=""
        accessibilityIgnoresInvertColors
      />
      <YStack flex={1} gap={2}>
        <AppText size="caption" tone="brand" bold>
          오늘의 여행지
        </AppText>
        <AppText size="title" numberOfLines={1}>
          {destination.name}
        </AppText>
        <AppText size="caption" tone="muted" numberOfLines={2}>
          {destination.tagline}
        </AppText>
      </YStack>
    </XStack>
  </Touchable>
);
