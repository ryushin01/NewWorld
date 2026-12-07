// 화면 맨 위 제목 줄입니다. 왼쪽 뒤로(또는 닫기) 버튼, 가운데 제목, 오른쪽 자리로 나뉩니다.

import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { View, XStack } from 'tamagui';
import { Touchable } from './pressable';
import { AppText } from './typography';
import { AppIcon } from './icon';
import { ArrowLeft, X } from './icons';

type HeaderProps = {
  title: string;
  right?: ReactNode;
  closeIcon?: boolean;
  onBack?: () => void;
  // 탭의 첫 화면처럼 돌아갈 곳이 없으면 뒤로 버튼을 숨깁니다.
  hideBack?: boolean;
};

export const Header = ({ title, right, closeIcon, onBack, hideBack }: HeaderProps) => {
  const router = useRouter();
  // 노치·상태 표시줄 높이만큼 위를 비웁니다.
  const { top } = useSafeAreaInsets();
  // 모달처럼 아래에서 올라온 화면은 X, 옆으로 들어온 화면은 화살표를 씁니다.
  const Icon = closeIcon ? X : ArrowLeft;
  return (
    <View paddingTop={top} backgroundColor="surface">
      <XStack height={52} alignItems="center" paddingHorizontal={8}>
        {/* 버튼이 없어도 같은 너비(44)의 빈 칸을 둬 제목이 가운데에 머뭅니다. */}
        {hideBack ? (
          <View width={44} />
        ) : (
          <Touchable
            // onBack을 넘기지 않으면 기본으로 한 화면 뒤로 갑니다.
            onPress={onBack ?? (() => router.back())}
            accessibilityLabel={closeIcon ? '닫기' : '뒤로 가기'}
            alignItems="center"
            justifyContent="center"
          >
            <AppIcon icon={Icon} color="ink" size={24} strokeWidth={1.75} />
          </Touchable>
        )}
        <View flex={1} alignItems="center">
          {/* 화면 제목이라 header 역할을 줍니다(웹에서는 heading). 길면 한 줄에서 말줄임표로 자릅니다. */}
          <AppText size="row" tone="ink" numberOfLines={1} accessibilityRole="header">
            {title}
          </AppText>
        </View>
        {/* 오른쪽 자리도 최소 44 너비를 두어 왼쪽 버튼과 균형을 맞춥니다. */}
        <View minWidth={44} alignItems="flex-end">
          {right}
        </View>
      </XStack>
    </View>
  );
};

/** 제목 줄 오른쪽의 글자 버튼(저장, 삭제 등). */
export const HeaderTextButton = ({
  label,
  onPress,
  danger,
}: {
  label: string;
  onPress: () => void;
  danger?: boolean;
}) => (
  <Touchable
    onPress={onPress}
    accessibilityLabel={label}
    alignItems="center"
    justifyContent="center"
    paddingHorizontal={8}
  >
    <AppText tone={danger ? 'danger' : 'muted'}>{label}</AppText>
  </Touchable>
);
