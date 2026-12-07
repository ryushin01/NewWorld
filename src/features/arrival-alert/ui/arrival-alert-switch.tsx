// MY 화면의 "근처 여행지 도착 알림" 스위치입니다.

import { useState } from 'react';
import { Alert, Linking, Platform, Switch } from 'react-native';
import { toast } from 'sonner-native';
import { View, XStack, YStack } from 'tamagui';
import { AppText, Touchable, webHidden } from '@/shared/ui';
import {
  disableArrivalAlert,
  enableArrivalAlert,
  isArrivalAlertEnabled,
  type EnableResult,
} from '../model/settings';
import { MAX_REGIONS } from '../model/regions';
import { useSubmitLock } from '@/shared/lib';

/** 한 칸은 위치 갱신 지역으로 씁니다. */
const NEARBY_COUNT = MAX_REGIONS - 1;

/** Exclude<EnableResult, 'enabled'>는 유니언에서 'enabled'만 뺀 타입입니다. 실패 이유마다 안내 문장을 둡니다. */
const DENIED: Record<Exclude<EnableResult, 'enabled'>, string> = {
  'location-denied': '위치 권한이 없어 알림을 켜지 못했습니다.',
  'background-denied': "위치 접근을 '항상 허용'으로 바꿔야 앱을 닫아도 알려 드릴 수 있습니다.",
  'notification-denied': '알림 권한이 없어 알림을 켜지 못했습니다.',
  unavailable: '이 기기에서는 위치 기반 지역 알림을 쓸 수 없습니다.',
};

/** 권한을 묻기 전에 왜 '항상 허용'이 필요한지 먼저 설명합니다. Alert는 콜백 방식이라 Promise로 감쌉니다. */
const confirm = () =>
  new Promise<boolean>((resolve) =>
    Alert.alert(
      '근처 여행지 도착 알림',
      "앱을 닫아 두어도 여행지 근처에 도착하면 알려 드리려면 위치 접근을 '항상 허용'으로 설정해야 합니다. 위치는 기기 안에서만 쓰고 서버로 보내지 않습니다.",
      [
        { text: '취소', style: 'cancel', onPress: () => resolve(false) },
        { text: '계속', onPress: () => resolve(true) },
      ],
      // Android에서 창 바깥을 눌러 닫아도 "취소"로 봅니다.
      { cancelable: true, onDismiss: () => resolve(false) },
    ),
  );

export const ArrivalAlertSwitch = ({ checkedIds }: { checkedIds: ReadonlySet<string> }) => {
  // 함수 자체를 넘기면(호출하지 않고) 처음 렌더에서 한 번만 불러 초기값으로 씁니다.
  const [enabled, setEnabled] = useState(isArrivalAlertEnabled);
  // 요청이 진행되는 동안 스위치를 잠그는 표시입니다.
  const [busy, setBusy] = useState(false);
  // 권한 창이 뜨는 동안 다시 누르면 요청이 겹치므로 막습니다.
  const lock = useSubmitLock();

  // 누를 때마다 켜기·끄기를 바꾸는 비동기 처리입니다.
  const toggle = async () => {
    if (!lock.take()) return;
    setBusy(true);
    try {
      // 켜져 있을 때 누르는 것은 끄기입니다.
      if (enabled) {
        await disableArrivalAlert();
        setEnabled(false);
        return;
      }
      // 웹에는 지역 감시(geofencing)와 백그라운드 위치가 없어, 위치 권한을 묻기 전에 알립니다.
      if (Platform.OS === 'web') {
        Alert.alert(
          '알림을 켜지 못했습니다',
          '웹 데모에서는 근처 여행지 도착 알림을 쓸 수 없습니다. iOS·Android 앱에서 켤 수 있습니다.',
        );
        return;
      }
      if (!(await confirm())) return;
      const result = await enableArrivalAlert(checkedIds);
      if (result === 'enabled') {
        setEnabled(true);
        toast.success('근처 여행지에 도착하면 알려 드릴게요.');
        return;
      }
      Alert.alert(
        '알림을 켜지 못했습니다',
        DENIED[result],
        // 기기가 지원하지 않으면 설정에서 바꿀 것이 없으므로 닫기만 둡니다.
        result === 'unavailable'
          ? [{ text: '닫기', style: 'cancel' }]
          : [
              { text: '닫기', style: 'cancel' },
              // 권한을 거절했을 때 바로 바꿀 수 있게 앱 설정 화면을 엽니다.
              { text: '설정 열기', onPress: () => Linking.openSettings() },
            ],
      );
    } catch {
      toast.error('알림 설정을 바꾸지 못했습니다.');
    } finally {
      // 성공·실패·중간 return 어느 경우에도 잠금과 로딩 표시를 풀어 다시 누를 수 있게 합니다.
      lock.release();
      setBusy(false);
    }
  };

  return (
    <Touchable
      testID="arrival-alert"
      onPress={toggle}
      // 요청 중에는 다시 누르지 못합니다.
      disabled={busy}
      // 줄 전체가 하나의 스위치로 읽힙니다. 켜짐 여부는 accessibilityState.checked로 알립니다.
      accessibilityRole="switch"
      accessibilityLabel="근처 여행지 도착 알림"
      // 낭독기가 이름 다음에 덧붙여 읽는 부가 설명입니다.
      accessibilityHint={`아직 인증하지 않은 가까운 여행지 ${NEARBY_COUNT}곳의 3km 안에 들어가면 알려 드립니다`}
      accessibilityState={{ checked: enabled, busy }}
    >
      {/* 한 줄 전체가 눌리는 영역이며 높이는 최소 44px(접근성 권장 크기)입니다. */}
      <XStack alignItems="center" gap={12} minHeight={44}>
        {/* 글자 영역이 남는 너비를 차지하고, 스위치는 오른쪽 끝에 놓입니다. */}
        <YStack flex={1} gap={2}>
          <AppText>근처 여행지 도착 알림</AppText>
          <AppText size="caption" tone="muted">
            아직 인증하지 않은 가까운 여행지 {NEARBY_COUNT}곳의 3km 안에 들어가면 알려 드려요. 멀리
            이동하면 새 위치 기준으로 다시 고릅니다.
          </AppText>
        </YStack>
        <View
          // 진짜 Switch는 모양만 보여 주고 누름·낭독은 바깥 Touchable이 맡습니다(두 번 읽히거나 따로 눌리지 않게).
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no"
          {...webHidden}
        >
          <Switch value={enabled} />
        </View>
      </XStack>
    </Touchable>
  );
};
