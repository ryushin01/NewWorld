import { View, YStack } from 'tamagui';
import { BADGE_RARITIES, type BadgeRarity } from '@/entities/destination';
import { formatDay } from '@/shared/lib';
import {
  AppIcon,
  AppText,
  Compass,
  Crown,
  DoorOpen,
  Footprints,
  Ghost,
  Globe,
  Lock,
  Medal,
  Route,
  Sparkles,
  TreePalm,
  Trophy,
  Landmark,
  Map as MapIcon,
  Star,
  type ColorName,
  type LucideIcon,
} from '@/shared/ui';
import type { BadgeIcon, BadgeStatus } from '../model/badges';

/** 뱃지 그림 이름 → Lucide 아이콘. Record<BadgeIcon, …>라 그림 이름이 늘면 여기를 빠뜨릴 수 없습니다. */
const ICONS: Record<BadgeIcon, LucideIcon> = {
  footprints: Footprints,
  medal: Medal,
  sparkles: Sparkles,
  globe: Globe,
  route: Route,
  door: DoorOpen,
  paradise: TreePalm,
  afterlife: Ghost,
  divine: Crown,
  compass: Compass,
  landmark: Landmark,
  map: MapIcon,
  star: Star,
  trophy: Trophy,
};

/** 희귀도별 테두리·아이콘 색과 바탕색(테마 토큰, 어두운 화면에서도 대비 4.5:1 이상) */
const TONES: Record<BadgeRarity, { ring: ColorName; soft: ColorName }> = {
  common: { ring: 'badgeCommon', soft: 'badgeCommonSoft' },
  uncommon: { ring: 'badgeUncommon', soft: 'badgeUncommonSoft' },
  rare: { ring: 'badgeRare', soft: 'badgeRareSoft' },
  epic: { ring: 'badgeEpic', soft: 'badgeEpicSoft' },
  legendary: { ring: 'badgeLegendary', soft: 'badgeLegendarySoft' },
  mythic: { ring: 'badgeMythic', soft: 'badgeMythicSoft' },
};

/**
 * 획득한 뱃지는 희귀도 색과 날짜로, 아직이면 자물쇠와 진행도(3/5)로 보여 줍니다.
 * 희귀도는 색과 함께 글자(일반·고급…)로도 적어 색에만 의존하지 않습니다.
 */
export const BadgeMedal = ({ status, size = 72 }: { status: BadgeStatus; size?: number }) => {
  const { badge, earned, current, target, earnedAt } = status;
  const rarity = BADGE_RARITIES[badge.rarity];
  const tone = TONES[badge.rarity];
  return (
    <YStack
      testID={`badge-${badge.id}`}
      width={size + 32}
      alignItems="center"
      gap={6}
      // 메달 하나를 화면 낭독기가 한 번에 읽도록 묶고, 이름·등급·상태·설명을 한 문장으로 줍니다.
      accessible
      accessibilityLabel={`${badge.name}, ${rarity.label} 등급, ${
        earned ? `획득, ${earnedAt ? formatDay(earnedAt) : ''}` : `미획득, ${current}/${target}`
      }, ${badge.description}`}
    >
      <View
        width={size}
        height={size}
        borderRadius={size / 2}
        alignItems="center"
        justifyContent="center"
        borderWidth={earned ? 3 : 2}
        // 못 받은 뱃지는 점선과 회색이라 색을 구분하지 못해도 알 수 있습니다.
        borderStyle={earned ? 'solid' : 'dashed'}
        borderColor={earned ? tone.ring : 'muted'}
        backgroundColor={earned ? tone.soft : 'surfaceMuted'}
      >
        <AppIcon
          icon={earned ? ICONS[badge.icon] : Lock}
          size={size * 0.42}
          color={earned ? tone.ring : 'muted'}
          strokeWidth={1.75}
        />
      </View>
      <AppText size="caption" tone="ink" bold textAlign="center" numberOfLines={2}>
        {badge.name}
      </AppText>
      <AppText size="caption" tone="muted" textAlign="center">
        {earned && earnedAt ? formatDay(earnedAt) : `${current}/${target}`}
      </AppText>
      <AppText size="caption" tone="muted" textAlign="center">
        {rarity.label}
      </AppText>
    </YStack>
  );
};
