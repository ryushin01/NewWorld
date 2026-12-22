// 설정·목록 화면의 한 줄(제목, 부제목, 왼쪽 아이콘, 오른쪽 화살표)과 줄 사이 구분선입니다.

import type { ReactNode } from 'react';
import { View, XStack, YStack } from 'tamagui';
import { Touchable } from './pressable';
import { AppText } from './typography';
import { AppIcon } from './icon';
import { ChevronRight } from './icons';

type ListRowProps = {
  title: string;
  subtitle?: string;
  icon?: ReactNode;
  chevron?: boolean;
  onPress?: () => void;
  testID?: string;
};

export const ListRow = ({ title, subtitle, icon, chevron, onPress, testID }: ListRowProps) => (
  <Touchable
    testID={testID}
    onPress={onPress}
    // 화면 낭독기는 제목과 부제목을 한 번에 읽습니다. 접근 이름은 보이는 글자에서 바로 만듭니다(WCAG 2.5.3, 이름에 보이는 글자 포함). 정보가 모두 화면에 보이므로 따로 라벨을 붙이지 않습니다.
    paddingHorizontal={20}
    paddingVertical={14}
    // 누르는 동안 바탕이 살짝 어두워집니다.
    backgroundColor="surface press:surfaceMuted"
  >
    <XStack alignItems="center" gap={14}>
      {/* 아이콘 크기가 달라도 폭을 24로 맞춰 줄마다 제목 시작 위치가 같게 합니다. */}
      {icon ? (
        <View width={24} alignItems="center">
          {icon}
        </View>
      ) : null}
      {/* 남는 폭을 모두 차지해 오른쪽 화살표를 끝으로 밀어 냅니다. */}
      <YStack flex={1} gap={2}>
        <AppText numberOfLines={1}>{title}</AppText>
        {subtitle ? (
          <AppText size="caption" tone="muted" numberOfLines={1}>
            {subtitle}
          </AppText>
        ) : null}
      </YStack>
      {/* 오른쪽 화살표(>)는 "누르면 다른 화면으로 간다"는 표시입니다. */}
      {chevron ? <AppIcon icon={ChevronRight} size={18} color="muted" strokeWidth={1.75} /> : null}
    </XStack>
  </Touchable>
);

/** inset만큼 왼쪽을 띄운 1px 구분선입니다. */
export const Divider = ({ inset = 0 }: { inset?: number }) => (
  <View height={1} backgroundColor="line" marginLeft={inset} />
);
