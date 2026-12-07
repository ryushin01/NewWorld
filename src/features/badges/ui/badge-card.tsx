import type { Ref } from 'react';
import { View, XStack, YStack, type TamaguiElement } from 'tamagui';
import { ProfileAvatar } from '@/entities/profile';
import { AppText } from '@/shared/ui';
import type { BadgeStatus } from '../model/badges';
import { BadgeMedal } from './badge-medal';

/** 카드(360px 너비)에 한 번에 담는 뱃지 개수입니다. 넘으면 "외 N개"로 줄입니다. */
const SHOWN = 9;

/** 뱃지를 모은 사람. 닉네임은 제목에 붙이고 사진은 제목 옆에 둡니다. */
export type BadgeOwner = { nickname: string; avatarUrl: string | null };

/** owner가 있으면 '유신의 기념 뱃지'처럼 닉네임과 프로필 사진을 넣습니다. */
type BadgeCardProps = {
  statuses: BadgeStatus[];
  dateLabel: string;
  owner?: BadgeOwner;
  // 프로필 사진이 준비되면 부릅니다. 이미지로 찍기 전에 기다릴 때 씁니다.
  onAvatarReady?: () => void;
  // React 19에서는 ref도 일반 prop이라 forwardRef 없이 받습니다. 이 ref로 카드를 이미지로 찍습니다.
  ref?: Ref<TamaguiElement>;
};

/** 공유용 뱃지 카드. 받은 뱃지를 최근 순으로 9개까지 보여 줍니다. */
export const BadgeCard = ({ statuses, dateLabel, owner, onAvatarReady, ref }: BadgeCardProps) => {
  // sort는 배열을 제자리에서 바꾸지만 filter가 새 배열을 만들어 주어 원본은 그대로입니다. 획득일이 늦은 것부터 놓습니다.
  const earned = statuses
    // 받은 뱃지만 남깁니다.
    .filter((item) => item.earned)
    .sort((a, b) => (b.earnedAt ?? '').localeCompare(a.earnedAt ?? ''));
  // 카드에 담지 못한 뱃지 수입니다.
  const rest = earned.length - SHOWN;
  return (
    <View
      ref={ref}
      // Android가 이 View를 그리기 최적화로 없애면 찍을 수 없어 남겨 두라고 알립니다.
      collapsable={false}
      testID="badge-card"
      // 공유 이미지의 고정 너비입니다. 기기 화면 크기와 상관없이 같은 모양으로 찍힙니다.
      width={360}
      backgroundColor="surface"
      borderRadius={16}
      padding={20}
      gap={16}
      borderWidth={1}
      borderColor="line"
    >
      <XStack gap={12} alignItems="center">
        {/* 주인이 있으면 프로필 사진을 제목 옆에 보여 줍니다. */}
        {owner ? (
          <ProfileAvatar
            nickname={owner.nickname}
            uri={owner.avatarUrl}
            size={52}
            // 프로필 사진이 다 뜨면 부른 쪽에 알립니다(이미지로 찍기 전에 기다리는 데 씁니다).
            onReady={onAvatarReady}
          />
        ) : null}
        {/* 제목과 "전체 N개 가운데 M개" 요약입니다. */}
        <YStack gap={4} flex={1}>
          {/* 낭독기가 카드 제목(header)으로 읽습니다. */}
          <AppText size="headline" accessibilityRole="header">
            {owner ? `${owner.nickname}의 기념 뱃지` : '신세계 기념 뱃지'}
          </AppText>
          <AppText tone="muted">
            {statuses.length}개 가운데 {earned.length}개를 모았어요
          </AppText>
        </YStack>
      </XStack>
      <XStack flexWrap="wrap" justifyContent="center" gap={4}>
        {/* 최근에 받은 뱃지부터 SHOWN개만 그립니다. */}
        {earned.slice(0, SHOWN).map((status) => (
          <BadgeMedal key={status.badge.id} status={status} size={56} />
        ))}
      </XStack>
      {/* 다 보여 주지 못한 뱃지 수를 "외 N개"로 알립니다. */}
      {rest > 0 ? (
        <AppText tone="muted" textAlign="center">
          외 {rest}개
        </AppText>
      ) : null}
      <AppText size="caption" tone="muted" textAlign="right">
        신세계 · {dateLabel}
      </AppText>
    </View>
  );
};
