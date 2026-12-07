import { XStack, YStack } from 'tamagui';
import { AppIcon, AppText, Touchable, Star } from '@/shared/ui';

type RatingFieldProps = { value: number | null; onChange: (next: number | null) => void };

/** 별점 1~5. 같은 별을 다시 누르면 별점을 지웁니다. 별 다섯 개가 라디오 버튼 묶음처럼 동작합니다. */
export const RatingField = ({ value, onChange }: RatingFieldProps) => (
  <YStack gap={8}>
    <AppText size="caption" tone="muted" bold>
      별점 {value ? `${value}점` : '없음'}
    </AppText>
    <XStack accessibilityRole="radiogroup">
      {/* 별 다섯 개를 만들고, 각각이 라디오 항목 하나입니다. */}
      {[1, 2, 3, 4, 5].map((score) => (
        <Touchable
          key={score}
          testID={`rating-${score}`}
          // 별 하나가 라디오 항목이라 낭독기가 "N점, 선택됨"처럼 읽습니다.
          accessibilityRole="radio"
          accessibilityLabel={`${score}점`}
          // radio 역할에서는 checked로 선택 여부를 읽어 줍니다(selected는 일부 낭독기용).
          accessibilityState={{ checked: value === score, selected: value === score }}
          // 고른 점수를 다시 누르면 null로 별점을 지웁니다.
          onPress={() => onChange(value === score ? null : score)}
          alignItems="center"
          justifyContent="center"
        >
          <AppIcon
            icon={Star}
            size={28}
            strokeWidth={1.5}
            color="ink"
            // 고른 점수까지 별을 채웁니다.
            fill={value && score <= value ? 'brand' : undefined}
          />
        </Touchable>
      ))}
    </XStack>
  </YStack>
);
