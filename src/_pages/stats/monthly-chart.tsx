import { View, XStack, YStack } from 'tamagui';
import { AppText } from '@/shared/ui';

/** 막대 그래프 영역의 높이(px)입니다. */
const HEIGHT = 120;

/** 월별 기록 수 막대 그래프. 막대 대비를 위해 글자용 브랜드 색(4.5:1 이상)을 씁니다. */
export const MonthlyChart = ({ monthly }: { monthly: number[] }) => {
  // 기록이 하나도 없어도 0으로 나누지 않게 최소 1로 둡니다.
  const max = Math.max(1, ...monthly);
  // 가장 많은 달에만 숫자를 적어 그래프가 붐비지 않게 합니다.
  const peak = monthly.indexOf(Math.max(...monthly));
  // 화면 낭독기용 설명. 그래프는 이미지 하나로 읽고, 기록이 있는 달만 문장으로 알려 줍니다.
  const description = monthly
    .map((count, index) => (count > 0 ? `${index + 1}월 ${count}건` : ''))
    .filter(Boolean)
    .join(', ');
  return (
    <XStack
      testID="stats-monthly"
      accessible
      // 막대 하나씩이 아니라 그래프 전체를 이미지 하나로 읽습니다.
      accessibilityRole="image"
      accessibilityLabel={`월별 기록 수. ${description || '기록 없음'}`}
      height={HEIGHT + 44}
      // 막대가 아래 기준선에서 위로 자라도록 아래쪽에 맞춥니다.
      alignItems="flex-end"
      gap={2}
    >
      {monthly.map((count, index) => (
        <YStack key={index} flex={1} alignItems="center" gap={4}>
          {count > 0 && index === peak ? (
            <AppText size="caption" tone="ink" bold>
              {count}
            </AppText>
          ) : null}
          {/* 기록이 없는 달은 높이 2의 선만, 있는 달은 비율에 맞춘 막대(최소 4)를 그립니다. */}
          <View
            width="70%"
            height={count === 0 ? 2 : Math.max(4, (count / max) * HEIGHT)}
            backgroundColor={count === 0 ? 'line' : 'brandText'}
            borderTopLeftRadius={count === 0 ? 0 : 4}
            borderTopRightRadius={count === 0 ? 0 : 4}
          />
          <AppText size="caption" tone="muted" fontSize={11}>
            {index + 1}
          </AppText>
        </YStack>
      ))}
    </XStack>
  );
};
