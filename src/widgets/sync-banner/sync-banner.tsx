import { useRouter } from 'expo-router';
import { XStack } from 'tamagui';
import { useSyncState } from '@/shared/api';
import { AppIcon, AppText, Touchable, CloudOff, RefreshCw, TriangleAlert } from '@/shared/ui';

/** 끊겼거나 서버에 올리지 못한 변경이 있을 때만 지도 위에 나타나는 작은 띠입니다. 누르면 동기화 화면으로 갑니다. */
export const SyncBanner = () => {
  const router = useRouter();
  // 오프라인 대기열의 상태(연결 여부, 보낼 작업 목록)를 구독합니다.
  const { online, ops } = useSyncState();
  // 실패한 작업 수입니다. 나머지는 아직 보내지 못한 대기 작업입니다.
  const failed = ops.filter((op) => op.status === 'failed').length;
  const pending = ops.length - failed;
  // 연결되어 있고 보낼 것도 없으면 아무것도 그리지 않습니다.
  if (online && ops.length === 0) return null;

  // 실패 → 경고, 연결됨 → 새로 고침, 끊김 → 구름에 빗금.
  const Icon = failed > 0 ? TriangleAlert : online ? RefreshCw : CloudOff;
  // 상태에 맞는 안내 글: 실패가 있으면 실패 건수, 대기가 있으면 대기 건수, 없으면 오프라인입니다.
  const label =
    failed > 0 ? `동기화 실패 ${failed}건` : pending > 0 ? `동기화 대기 ${pending}건` : '오프라인';
  return (
    <Touchable
      testID="sync-banner"
      onPress={() => router.push('/sync')}
      accessibilityLabel={`${label}, 동기화 화면 열기`}
      // 건수가 바뀌면 화면 낭독기에 알려 줍니다.
      accessibilityLiveRegion="polite"
      paddingHorizontal={14}
      borderRadius={22}
      backgroundColor="ink"
      justifyContent="center"
    >
      <XStack alignItems="center" gap={8}>
        <AppIcon icon={Icon} size={16} color="surface" strokeWidth={1.75} />
        <AppText size="caption" tone="inverse" bold>
          {label}
        </AppText>
      </XStack>
    </Touchable>
  );
};
