// 주요 버튼(Button)과 화면 아래에 붙는 큰 버튼(BottomCta)입니다.

import { ActivityIndicator } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { XStack } from 'tamagui';
import { useColors } from './colors';
import { Touchable } from './pressable';
import { AppIcon } from './icon';
import type { LucideIcon } from './icons';
import { AppText } from './typography';

type ButtonProps = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  // primary는 꽉 찬 검정, outline은 테두리만, danger는 빨간 테두리(삭제 등)입니다.
  variant?: 'primary' | 'outline' | 'danger';
  testID?: string;
};

export const Button = ({
  label,
  onPress,
  disabled,
  loading,
  variant = 'primary',
  testID,
}: ButtonProps) => {
  // ActivityIndicator는 Tamagui 토큰을 모르므로 지금 모드의 실제 색 값을 꺼내 넘깁니다.
  const colors = useColors();
  // 저장 중(loading)에도 다시 누르지 못하게 막습니다.
  const inactive = disabled || loading;
  const primary = variant === 'primary';
  return (
    <Touchable
      testID={testID}
      // 눌러도 아무 일도 없게 onPress를 아예 빼, 웹에서는 손가락 모양 커서도 나오지 않습니다.
      onPress={inactive ? undefined : onPress}
      accessibilityLabel={label}
      // `!!`는 값을 true·false로 바꾸는 짧은 쓰임입니다(undefined → false).
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      minHeight={52}
      // 가운데 놓인 짧은 버튼("다시 시도" 등)도 글자가 테두리에 붙지 않게 좌우 여백을 둡니다.
      paddingHorizontal={24}
      borderRadius={6}
      alignItems="center"
      justifyContent="center"
      backgroundColor={primary ? (inactive ? 'muted' : 'ink') : 'surface'}
      borderWidth={primary ? 0 : 1}
      borderColor={variant === 'danger' ? 'danger' : 'ink'}
    >
      {/* 버튼 이름과 busy 상태가 이미 알리므로 돌림표는 낭독에서 뺍니다(웹에서 이름 없는 progressbar가 되지 않게). */}
      {loading ? (
        <ActivityIndicator color={primary ? colors.surface : colors.ink} aria-hidden />
      ) : (
        <AppText
          bold
          tone={primary ? 'inverse' : variant === 'danger' ? 'danger' : 'ink'}
          size="row"
        >
          {label}
        </AppText>
      )}
    </Touchable>
  );
};

/** 화면 하단에 꽉 차게 붙는 주요 버튼. Omit<ButtonProps, 'variant'>는 variant만 뺀 같은 props입니다. */
export const BottomCta = ({
  label,
  onPress,
  disabled,
  loading,
  testID,
}: Omit<ButtonProps, 'variant'>) => {
  // 아이폰 홈 표시줄처럼 화면 아래 가려지는 높이만큼 안쪽 여백을 둡니다.
  const { bottom } = useSafeAreaInsets();
  const colors = useColors();
  const inactive = disabled || loading;
  return (
    <Touchable
      testID={testID}
      onPress={inactive ? undefined : onPress}
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      // 'press:' 뒤의 색 토큰은 누르는 동안 바뀌는 색입니다(Tamagui).
      backgroundColor={inactive ? 'muted' : 'ink press:inkPressed'}
      paddingBottom={bottom}
    >
      <XStack minHeight={60} alignItems="center" justifyContent="center">
        {loading ? (
          <ActivityIndicator color={colors.surface} aria-hidden />
        ) : (
          <AppText bold tone="inverse" size="row">
            {label}
          </AppText>
        )}
      </XStack>
    </Touchable>
  );
};

/** 아이콘 위, 글자 아래로 쌓은 세로 버튼. flex={1}이라 가로로 늘어놓으면 폭을 똑같이 나눠 가집니다. */
export const ActionButton = ({
  label,
  icon,
  onPress,
}: {
  label: string;
  icon: LucideIcon;
  onPress: () => void;
}) => (
  <Touchable
    onPress={onPress}
    accessibilityLabel={label}
    flex={1}
    alignItems="center"
    justifyContent="center"
    paddingVertical={8}
    gap={4}
  >
    <AppIcon icon={icon} size={20} color="ink" strokeWidth={1.5} />
    <AppText size="caption" tone="ink">
      {label}
    </AppText>
  </Touchable>
);
