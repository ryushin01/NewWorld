// 여행지 목록의 카드 하나(사진, 이름, 분류·지역·시대, 한 줄 소개, 가고 싶어요 하트)입니다.

import { Image } from 'expo-image';
import { View, XStack, YStack } from 'tamagui';
import { AppIcon, AppText, Touchable, Check, Heart } from '@/shared/ui';
import { LORE_LABELS } from '../model/myth';
import type { Destination } from '../model/types';

type DestinationCardProps = {
  destination: Destination;
  wishlisted: boolean;
  visited: boolean;
  onPress: () => void;
  onToggleWish: () => void;
  // 가까운 순으로 볼 때 표시하는 거리
  distance?: string;
};

/** 카드와 하트 버튼은 겹치지 않고 형제 요소로 둡니다. 버튼 안에 버튼을 넣으면 화면 낭독기가 각각 초점을 잡지 못합니다. */
export const DestinationCard = ({
  destination,
  wishlisted,
  visited,
  onPress,
  onToggleWish,
  distance,
}: DestinationCardProps) => (
  // 카드 바깥 여백입니다. 하트 버튼을 얹을 기준 상자이기도 합니다.
  <View paddingHorizontal={20} paddingBottom={20}>
    <Touchable
      testID={`destination-${destination.id}`}
      onPress={onPress}
      // 화면 낭독기가 카드의 정보를 한 문장으로 읽게 이어 붙입니다.
      accessibilityLabel={`${destination.name}, ${LORE_LABELS[destination.lore]}, ${distance ? `${distance}, ` : ''}${destination.location}, ${destination.tagline}${visited ? ', 다녀옴' : ''}`}
    >
      <YStack gap={10}>
        {/* 사진 칸. 둥근 모서리 밖으로 사진이 넘치지 않게 overflow를 숨기고, 사진이 뜨기 전에는 옅은 바탕이 보입니다. */}
        <View height={190} borderRadius={12} overflow="hidden" backgroundColor="surfaceMuted">
          <Image
            source={destination.image}
            style={{ width: '100%', height: '100%' }}
            // 칸을 꽉 채우고 넘치는 부분은 잘라 냅니다.
            contentFit="cover"
            // 사진이 뜰 때 120ms 동안 서서히 나타납니다.
            transition={120}
            // 카드 이름이 여행지를 알리므로 사진은 장식입니다. expo-image 웹은 alt가 아니라 이 값을 <img alt>로 씁니다.
            accessibilityLabel=""
            accessibilityIgnoresInvertColors
          />
        </View>
        <YStack gap={2}>
          <XStack alignItems="center" gap={6}>
            {/* flexShrink로 긴 이름이 줄어들며 말줄임표가 되어, 옆의 "다녀옴" 표시가 밀려나지 않습니다. */}
            <AppText size="title" numberOfLines={1} flexShrink={1}>
              {destination.name}
            </AppText>
            {/* Fragment(<>…</>)로 아이콘과 글자를 함께 그리거나 함께 뺍니다. 색이 없어도 "다녀옴" 글자로 구분됩니다. */}
            {visited ? (
              <>
                <AppIcon icon={Check} size={18} color="brandText" strokeWidth={2.5} />
                <AppText size="caption" tone="brand">
                  다녀옴
                </AppText>
              </>
            ) : null}
          </XStack>
          <AppText size="caption" tone="muted" numberOfLines={1}>
            {distance ? `${distance} · ` : ''}
            {LORE_LABELS[destination.lore]} · {destination.location} · {destination.era}
          </AppText>
          {/* 한 줄 소개는 두 줄까지만 보입니다. */}
          <AppText numberOfLines={2}>{destination.tagline}</AppText>
        </YStack>
      </YStack>
    </Touchable>
    {/* 하트 버튼은 사진 오른쪽 위에 겹쳐 띄웁니다. */}
    <View position="absolute" top={8} right={28}>
      <Touchable
        testID={`wish-${destination.id}`}
        onPress={onToggleWish}
        accessibilityRole="button"
        accessibilityLabel={`${destination.name} 가고 싶어요`}
        // 하트를 켰는지 끈 상태를 함께 알려 줍니다.
        accessibilityState={{ selected: wishlisted }}
        width={44}
        height={44}
        borderRadius={22}
        backgroundColor="surface"
        alignItems="center"
        justifyContent="center"
      >
        <AppIcon
          icon={Heart}
          size={22}
          color={wishlisted ? 'danger' : 'ink'}
          // 켜면 하트 안쪽을 채우고, 끄면 윤곽선만 남깁니다.
          fill={wishlisted ? 'danger' : undefined}
          strokeWidth={1.75}
        />
      </Touchable>
    </View>
  </View>
);
