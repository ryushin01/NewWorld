import { Image } from 'expo-image';
import type { Ref } from 'react';
import { View, XStack, YStack, type TamaguiElement } from 'tamagui';
import { AppText } from '@/shared/ui';
import type { Destination } from '../model/types';

/** ref는 React 19부터 일반 prop입니다. TamaguiElement는 Tamagui View의 실제 요소 타입입니다. */
type PostcardProps = { destination: Destination; dateLabel: string; ref?: Ref<TamaguiElement> };

/** 공유용 엽서. 화면 밖에 그려 두고(destination-detail-page의 숨은 모달) 이미지로 찍어 공유합니다. */
export const Postcard = ({ destination, dateLabel, ref }: PostcardProps) => {
  return (
    <View
      ref={ref}
      // Android는 스타일만 있는 View를 그리기 단계에서 없애 버려 찍을 수 없습니다. 없애지 말라고 알려 줍니다.
      collapsable={false}
      // 엽서는 화면 크기와 상관없이 늘 같은 크기로 그려 공유 이미지가 일정합니다.
      width={360}
      backgroundColor="surface"
      borderRadius={16}
      overflow="hidden"
      borderWidth={1}
      borderColor="line"
    >
      <Image
        source={destination.image}
        style={{ width: 360, height: 240 }}
        contentFit="cover"
        accessibilityLabel=""
        accessibilityIgnoresInvertColors
      />
      <YStack padding={20} gap={6}>
        {/* 분류 이름은 왼쪽, 날짜는 오른쪽 끝에 둡니다. */}
        <XStack justifyContent="space-between" alignItems="center">
          <AppText size="caption" tone="brand" bold>
            {destination.realm === 'real' ? '실존 유적' : '환상 세계'}
          </AppText>
          <AppText size="caption" tone="muted">
            {dateLabel}
          </AppText>
        </XStack>
        <AppText size="headline">{destination.name}</AppText>
        <AppText tone="muted">{destination.tagline}</AppText>
        <AppText size="caption" tone="muted" marginTop={8}>
          신세계 · {destination.location}
        </AppText>
      </YStack>
    </View>
  );
};
