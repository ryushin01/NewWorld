// 현장 인증에 성공한 직후 띄우는 축하 창입니다. 새로 받은 뱃지가 있으면 함께 보여 주고 공유할 수 있습니다.

import { useState } from 'react';
import { AccessibilityInfo, Modal, ScrollView } from 'react-native';
import { View, XStack, YStack } from 'tamagui';
import type { Destination } from '@/entities/destination';
import { useProfile } from '@/entities/profile';
import { BadgeMedal, BadgeShareContent, type BadgeStatus } from '@/features/badges';
import { formatDay } from '@/shared/lib';
import { AppIcon, AppText, Button, BadgeCheck } from '@/shared/ui';

type CelebrationProps = {
  destination: Destination;
  checkedAt: string | null;
  badges: BadgeStatus[];
  // 공유 카드에 쓰는 전체 뱃지 상태(인증 뒤 기준)
  allBadges: BadgeStatus[];
  onClose: () => void;
  onOpenPassport: () => void;
};

export const Celebration = ({
  destination,
  checkedAt,
  badges,
  allBadges,
  onClose,
  onOpenPassport,
}: CelebrationProps) => {
  // 공유 카드에 닉네임·사진을 넣으려고 프로필을 읽습니다.
  const profileQuery = useProfile();
  const owner = profileQuery.data;
  // isPending은 "아직 데이터가 없음", fetchStatus 'idle'은 "가져오지도 않는 중"(예: 오프라인)입니다.
  // 둘을 함께 봐야 오프라인에서 영원히 "불러오는 중"으로 남지 않습니다.
  const ownerLoading = profileQuery.isPending && profileQuery.fetchStatus !== 'idle';
  // 새 모달을 겹치지 않고 같은 창의 내용을 뱃지 카드 화면으로 바꿉니다.
  const [sharing, setSharingState] = useState(false);
  const setSharing = (next: boolean) => {
    setSharingState(next);
    // 같은 창의 내용만 바뀌면 화면 낭독기는 모르므로 직접 알려 줍니다.
    if (next !== sharing) {
      AccessibilityInfo.announceForAccessibility(
        next ? '뱃지 카드 미리 보기로 바뀌었습니다' : '축하 화면으로 돌아왔습니다',
      );
    }
  };
  // 창이 닫힐 때는 안내 없이 처음 화면으로 되돌립니다(다음에 열 때 축하 화면부터).
  const close = () => {
    setSharingState(false);
    onClose();
  };
  // 실존 유적은 갈색, 환상 세계는 보라색 계열 글자 색을 씁니다.
  const accent = destination.realm === 'real' ? 'brandText' : 'fantasyText';
  return (
    // 인증 시각이 있을 때만 열립니다. onRequestClose는 Android 뒤로 버튼으로 닫을 때 불립니다.
    <Modal visible={checkedAt !== null} transparent animationType="fade" onRequestClose={close}>
      <View
        flex={1}
        // 뒤 화면을 어둡게 덮는 막입니다.
        backgroundColor="rgba(0,0,0,0.6)"
        alignItems="center"
        justifyContent="center"
        padding={16}
        // iOS 화면 낭독기가 창 바깥 요소를 읽지 않게 합니다.
        accessibilityViewIsModal
      >
        {/* 공유 중이면 뱃지 카드 미리 보기, 아니면 축하 내용을 보여 줍니다. */}
        {sharing ? (
          <BadgeShareContent
            statuses={allBadges}
            owner={owner}
            ownerLoading={ownerLoading}
            closeLabel="뒤로"
            onClose={() => setSharing(false)}
          />
        ) : (
          <YStack
            testID="checkin-celebration"
            width={360}
            // 좁은 화면에서도 창이 화면 밖으로 넘치지 않게 묶습니다.
            maxWidth="100%"
            maxHeight="90%"
            backgroundColor="surface"
            borderRadius={20}
            padding={24}
            gap={20}
          >
            {/* 작은 화면에서도 뱃지가 많으면 창 안에서 스크롤됩니다. */}
            <ScrollView contentContainerStyle={{ gap: 20, alignItems: 'center' }}>
              <YStack alignItems="center" gap={10}>
                <View
                  width={88}
                  height={88}
                  borderRadius={44}
                  borderWidth={4}
                  borderColor={accent}
                  alignItems="center"
                  justifyContent="center"
                >
                  <AppIcon icon={BadgeCheck} size={48} color={accent} strokeWidth={1.75} />
                </View>
                <AppText size="headline" textAlign="center" accessibilityRole="header">
                  스탬프를 찍었어요
                </AppText>
                <AppText textAlign="center">
                  {destination.name}
                  {destination.realm === 'fantasy' ? '의 현실 연고지' : ''}에 다녀왔음을
                  인증했습니다.
                </AppText>
                {/* 인증 시각이 있을 때만 날짜 줄을 그립니다. */}
                {checkedAt ? (
                  <AppText size="caption" tone="muted">
                    {formatDay(checkedAt)} 여행 여권에 기록됨
                  </AppText>
                ) : null}
              </YStack>
              {/* 새로 받은 뱃지가 있을 때만 뱃지 목록과 공유 버튼을 보여 줍니다. */}
              {badges.length > 0 ? (
                <YStack gap={12} alignItems="center" testID="checkin-new-badges">
                  <AppText size="title">새 기념 뱃지 {badges.length}개</AppText>
                  <XStack flexWrap="wrap" justifyContent="center" gap={8}>
                    {/* key는 목록에서 각 항목을 구분하는 값입니다. 순서가 바뀌어도 같은 항목을 알아보도록 고유한 id를 씁니다. */}
                    {badges.map((status) => (
                      <BadgeMedal key={status.badge.id} status={status} />
                    ))}
                  </XStack>
                  {/* 가운데 정렬 안에서도 Android에서 버튼이 줄어들지 않도록 가로를 채웁니다. */}
                  <View alignSelf="stretch">
                    <Button
                      testID="checkin-share-badges"
                      variant="outline"
                      label="뱃지 공유"
                      onPress={() => setSharing(true)}
                    />
                  </View>
                </YStack>
              ) : null}
            </ScrollView>
            <XStack gap={8}>
              <View flex={1}>
                <Button testID="checkin-close" variant="outline" label="닫기" onPress={close} />
              </View>
              <View flex={1}>
                <Button
                  testID="checkin-passport"
                  label="여권 보기"
                  // 여권으로 갈 때도 다음에 열 때를 위해 화면 상태를 되돌립니다.
                  onPress={() => {
                    setSharingState(false);
                    onOpenPassport();
                  }}
                />
              </View>
            </XStack>
          </YStack>
        )}
      </View>
    </Modal>
  );
};
