import { Image } from 'expo-image';
import { View, YStack } from 'tamagui';
import { formatDay } from '@/shared/lib';
import { AppIcon, AppText, Touchable, BadgeCheck } from '@/shared/ui';
import type { Destination } from '../model/types';

type StampProps = {
  destination: Destination;
  // 기록으로 처음 다녀온 해.
  year: number | null;
  // 현장 인증을 한 날짜(ISO). 있으면 기록이 없어도 찍힌 칸입니다.
  verifiedAt?: string | null;
  size: number;
  onPress: () => void;
};

/**
 * 여권의 도장 한 칸. 색이 없어도 구분되도록 상태를 글자로 함께 보여 줍니다.
 * 현장 인증: 사진, 인증 표시, '인증' 날짜 / 기록만: 사진과 연도 / 없음: 점선 빈 도장과 '미방문'.
 */
export const Stamp = ({ destination, year, verifiedAt = null, size, onPress }: StampProps) => {
  // 현장 인증 날짜가 있으면 인증한 도장입니다.
  const verified = verifiedAt !== null;
  // 인증했거나 기록이 있으면 찍힌 칸입니다.
  const stamped = verified || year !== null;
  // 실존은 갈색, 환상은 보라색 글자 토큰을 씁니다.
  const accent = destination.realm === 'real' ? 'brandText' : 'fantasyText';
  // 화면 낭독기 힌트로 읽을 상태 문장입니다.
  const state = verified
    ? `현장 인증 ${formatDay(verifiedAt)}`
    : year !== null
      ? `${year}년 방문`
      : '미방문';
  return (
    <Touchable
      testID={`stamp-${destination.id}`}
      onPress={onPress}
      // 접근 이름은 보이는 글자(미방문·이름·인증 날짜·연도)에서 바로 만듭니다(WCAG 2.5.3, 이름에 보이는 글자 포함).
      // 연도만 보이는 칸의 뜻("2026년 방문")은 앱의 화면 낭독기가 힌트로 이어 읽습니다.
      accessibilityHint={state}
      alignItems="center"
    >
      <YStack width={size} alignItems="center" gap={6}>
        {/* 인증 표시를 도장 오른쪽 아래에 겹치려고 바깥 View를 기준 상자로 둡니다. */}
        <View width={size} height={size}>
          <View
            width={size}
            height={size}
            borderRadius={size / 2}
            // 인증한 도장은 테두리를 두껍게 해 기록만 있는 도장과 구분합니다.
            borderWidth={verified ? 4 : 2}
            // 찍힌 칸은 실선, 빈 칸은 점선이라 색을 구분하지 못해도 알 수 있습니다.
            borderStyle={stamped ? 'solid' : 'dashed'}
            borderColor={stamped ? accent : 'muted'}
            overflow="hidden"
            alignItems="center"
            justifyContent="center"
            backgroundColor="surfaceMuted"
          >
            {/* 찍힌 칸은 여행지 사진, 아니면 '미방문' 글자를 보여 줍니다. */}
            {stamped ? (
              <Image
                source={destination.image}
                style={{ width: '100%', height: '100%' }}
                contentFit="cover"
                accessibilityLabel=""
                accessibilityIgnoresInvertColors
              />
            ) : (
              <AppText size="caption" tone="muted">
                미방문
              </AppText>
            )}
          </View>
          {/* 인증한 도장에만 오른쪽 아래에 인증 표시를 겹칩니다. */}
          {verified ? (
            <View
              testID={`stamp-${destination.id}-verified`}
              position="absolute"
              right={0}
              bottom={0}
              width={30}
              height={30}
              borderRadius={15}
              backgroundColor="surface"
              alignItems="center"
              justifyContent="center"
            >
              <AppIcon icon={BadgeCheck} size={26} color={accent} strokeWidth={2} />
            </View>
          ) : null}
        </View>
        <AppText size="caption" tone="ink" textAlign="center" numberOfLines={2}>
          {destination.name}
        </AppText>
        {/* 아래 글: 인증이면 날짜, 기록만 있으면 연도, 둘 다 없으면 아무것도 그리지 않습니다. */}
        {verified ? (
          <YStack alignItems="center">
            <AppText size="caption" color={accent} bold>
              현장 인증
            </AppText>
            <AppText size="caption" tone="muted">
              {formatDay(verifiedAt)}
            </AppText>
          </YStack>
        ) : year !== null ? (
          <AppText size="caption" tone="muted">
            {year}
          </AppText>
        ) : null}
      </YStack>
    </Touchable>
  );
};
