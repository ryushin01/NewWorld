// 당겨서 새로 고침(RefreshControl)과, 당길 수 없는 키보드·화면 낭독기·마우스를 위한 '새로 고침' 버튼입니다.
// 둘 다 useRefresh(use-refresh.ts)가 돌려준 값을 그대로 받습니다. 웹의 터치 당김은 버튼이 함께 그리는 WebPull이 맡습니다.

import { ActivityIndicator, Platform, RefreshControl } from 'react-native';
import { useColors } from './colors';
import { AppIcon } from './icon';
import { RefreshCw } from './icons';
import { Touchable } from './pressable';
import { WebPull } from './web-pull';
import { AppText } from './typography';

type RefreshProps = { refreshing: boolean; refresh: () => Promise<void>; status: string };

/**
 * ScrollView의 refreshControl에 넣을 요소를 만듭니다. 색은 목록 화면(FlashList)과 같게 시스템 기본을 씁니다.
 * 웹(react-native-web)의 RefreshControl은 당김을 처리하지 않고 감싸는 View만 더하므로 넣지 않습니다(버튼과 WebPull이 대신함).
 */
export const pullToRefresh = ({
  refreshing,
  refresh,
}: Pick<RefreshProps, 'refreshing' | 'refresh'>) =>
  Platform.OS === 'web' ? undefined : (
    <RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} />
  );

/** 당기는 제스처와 같은 일을 하는 아이콘 버튼입니다. floating이면 사진 위에 뜨는 둥근 버튼 모양이 됩니다. */
export const RefreshButton = ({
  refreshing,
  refresh,
  status,
  floating,
}: RefreshProps & { floating?: boolean }) => {
  const colors = useColors();
  return (
    <>
      <Touchable
        testID="refresh-button"
        // 불러오는 동안에는 누름 처리기를 빼 다시 누르지 못하게 합니다(Button과 같은 방식).
        onPress={refreshing ? undefined : () => void refresh()}
        accessibilityLabel="새로 고침"
        accessibilityState={{ busy: refreshing, disabled: refreshing }}
        alignItems="center"
        justifyContent="center"
        {...(floating
          ? { width: 44, height: 44, borderRadius: 22, backgroundColor: 'surface' }
          : {})}
      >
        {/* 버튼 이름과 busy 상태가 이미 알리므로 돌림표는 낭독에서 뺍니다(웹에서 이름 없는 progressbar가 되지 않게). */}
        {refreshing ? (
          <ActivityIndicator color={colors.ink} aria-hidden />
        ) : (
          <AppIcon icon={RefreshCw} color="ink" size={22} strokeWidth={1.75} />
        )}
      </Touchable>
      {/* 웹에서만 터치 당김을 듣고 진행 표시를 그립니다(iOS·Android에서는 null). 버튼 바로 뒤에 둬야 합니다. */}
      <WebPull refreshing={refreshing} refresh={refresh} />
      {/* 웹에는 announceForAccessibility가 없어, 눈에는 보이지 않는 status 영역으로 진행·결과를 읽어 줍니다. */}
      {Platform.OS === 'web' ? (
        <AppText
          role="status"
          position="absolute"
          width={1}
          height={1}
          overflow="hidden"
          opacity={0}
        >
          {status}
        </AppText>
      ) : null}
    </>
  );
};
