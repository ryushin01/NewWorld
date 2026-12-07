// 여행지 상세 화면의 현장 인증 영역입니다. 인증하면 여권에 스탬프가 찍히고 조건을 채운 뱃지를 받습니다.

import { useRouter } from 'expo-router';
import { useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { toast } from 'sonner-native';
import { XStack, YStack } from 'tamagui';
import { useCheckins } from '@/entities/checkin';
import type { Destination } from '@/entities/destination';
import { evaluateBadges, newlyEarned, type BadgeStatus } from '@/features/badges';
import { CHECK_IN_RADIUS_KM, useCheckIn } from '@/features/check-in';
import { isSupabaseConfigured } from '@/shared/config';
import { formatDay, formatDistance } from '@/shared/lib';
import { AppIcon, AppText, Button, BadgeCheck, LocateFixed } from '@/shared/ui';
import { Celebration } from './celebration';

/** 토스트는 화면 낭독기가 놓칠 수 있어 같은 문구를 함께 읽어 줍니다. 기본은 오류 토스트입니다. */
const notify = (message: string, error = true) => {
  if (error) toast.error(message);
  else toast(message);
  AccessibilityInfo.announceForAccessibility(message);
};

export const CheckInPanel = ({ destination }: { destination: Destination }) => {
  const router = useRouter();
  const checkins = useCheckins();
  // 위치 권한 확인, 거리 계산, 저장까지 하는 인증 함수입니다.
  const checkIn = useCheckIn();
  // 어느 버튼이 진행 중인지 기억해 그 버튼에만 돌림표를 보여 줍니다.
  const [pending, setPending] = useState<'gps' | 'demo' | null>(null);
  // 축하 창에 넘길 내용. null이면 창이 닫혀 있습니다.
  const [celebration, setCelebration] = useState<{
    checkedAt: string;
    badges: BadgeStatus[];
    allBadges: BadgeStatus[];
  } | null>(null);
  // 이 여행지를 이미 인증했는지 찾습니다. `?.`로 아직 목록이 없을 때도 오류 없이 undefined가 됩니다.
  const mine = checkins.data?.find((item) => item.catalogId === destination.id);
  const fantasy = destination.realm === 'fantasy';
  const accent = fantasy ? 'fantasyText' : 'brandText';

  const run = async (demo: boolean) => {
    setPending(demo ? 'demo' : 'gps');
    // 결과는 status로 구분되는 유니언 타입이라 switch에서 경우마다 다른 속성을 안전하게 읽습니다.
    const result = await checkIn(destination, { demo });
    setPending(null);
    switch (result.status) {
      case 'stamped':
        setCelebration({
          checkedAt: result.checkIn.checkedAt,
          // 인증 전후의 뱃지를 비교해 이번에 새로 받은 것만 고릅니다.
          badges: newlyEarned(result.before, result.after),
          allBadges: evaluateBadges(result.after),
        });
        return;
      case 'already':
        notify(`${formatDay(result.checkIn.checkedAt)}에 이미 인증한 곳입니다.`, false);
        return;
      case 'far':
        notify(
          `${fantasy ? '연고지' : '현장'}에서 ${formatDistance(result.distance)} 떨어져 있어요. ${CHECK_IN_RADIUS_KM}km 안에서 다시 시도해 주세요.`,
        );
        return;
      case 'denied':
        notify('현장 인증에는 위치 권한이 필요합니다. 설정에서 위치 접근을 허용해 주세요.');
        return;
      case 'error':
        notify('현장 인증을 하지 못했습니다. 잠시 후 다시 시도해 주세요.');
        return;
      // 모든 경우를 위에서 다뤘습니다. 새 status가 생기면 여기에 더합니다.
      default:
    }
  };

  return (
    <YStack
      testID="checkin-panel"
      marginHorizontal={20}
      marginBottom={12}
      padding={16}
      gap={12}
      borderRadius={12}
      borderWidth={1}
      // 인증한 곳은 테두리와 바탕에 색을 넣어 한눈에 구분합니다.
      borderColor={mine ? accent : 'line'}
      backgroundColor={mine ? (fantasy ? 'fantasySoft' : 'brandSoft') : 'surface'}
    >
      <XStack gap={8} alignItems="center">
        <AppIcon
          icon={mine ? BadgeCheck : LocateFixed}
          size={22}
          color={mine ? accent : 'ink'}
          strokeWidth={1.75}
        />
        <AppText size="title" accessibilityRole="header">
          현장 인증
        </AppText>
      </XStack>
      {/* 이미 인증했으면 완료 안내, 아니면 인증 버튼을 보여 줍니다. */}
      {mine ? (
        <AppText testID="checkin-done" tone="ink">
          {formatDay(mine.checkedAt)} 인증했어요
          {mine.method === 'demo' ? ' (데모 인증)' : ''}. 여행 여권에 스탬프가 찍혔습니다.
        </AppText>
      ) : (
        // `<>…</>`는 Fragment: 감싸는 요소를 더 만들지 않고 여러 요소를 묶습니다.
        <>
          <AppText>
            {fantasy ? '현실의 연고지' : '현장'} {CHECK_IN_RADIUS_KM}km 안에서 인증하면 여행 여권에
            스탬프가 찍히고, 조건을 채우면 기념 뱃지를 받아요.
          </AppText>
          <Button
            testID="checkin-gps"
            label="현재 위치로 인증하기"
            // 진행 중인 버튼에만 돌림표를 보이고, 어느 쪽이든 인증 중에는 두 버튼을 모두 막습니다.
            loading={pending === 'gps'}
            disabled={pending !== null}
            onPress={() => run(false)}
          />
          {/* 서버가 없는 데모 모드에서만, 현장에 가지 않고 인증해 보는 버튼을 보여 줍니다. */}
          {isSupabaseConfigured ? null : (
            <Button
              testID="checkin-demo"
              variant="outline"
              label="데모: 현장에 있는 것으로 인증"
              loading={pending === 'demo'}
              disabled={pending !== null}
              onPress={() => run(true)}
            />
          )}
        </>
      )}
      <Celebration
        destination={destination}
        // celebration이 null(창 닫힘)이면 빈 값을 넘겨 축하 창이 닫힌 채로 있습니다.
        checkedAt={celebration?.checkedAt ?? null}
        badges={celebration?.badges ?? []}
        allBadges={celebration?.allBadges ?? []}
        onClose={() => setCelebration(null)}
        onOpenPassport={() => {
          setCelebration(null);
          router.push('/passport');
        }}
      />
    </YStack>
  );
};
