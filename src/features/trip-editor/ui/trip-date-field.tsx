import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import dayjs from 'dayjs';
import { Platform } from 'react-native';
import { XStack, YStack } from 'tamagui';
import { AppText, Button } from '@/shared/ui';

type TripDateFieldProps = {
  label: string;
  value: string | null;
  error?: string;
  testID: string;
  onChange: (date: string | null) => void;
};

/** 날짜만 'YYYY-MM-DD'로 저장합니다(시간·시간대는 다루지 않음). */
const toDay = (date: Date) => dayjs(date).format('YYYY-MM-DD');

/** 여정의 출발·귀국 날짜 칸. 날짜를 정하지 않을 수도 있어 "날짜 정하기"와 "지우기" 버튼을 둡니다. */
export const TripDateField = ({ label, value, error, testID, onChange }: TripDateFieldProps) => {
  // 선택기가 열릴 때 보여 줄 날짜입니다. 값이 없으면 오늘입니다.
  const date = value ? dayjs(value).toDate() : new Date();
  const pickAndroid = () =>
    DateTimePickerAndroid.open({
      value: date,
      mode: 'date',
      // 고른 날짜를 'YYYY-MM-DD' 글자로 바꿔 넘깁니다.
      onValueChange: (_event, picked) => onChange(toDay(picked)),
    });
  return (
    <YStack gap={8}>
      <AppText size="caption" tone="muted" bold>
        {label}
      </AppText>
      <XStack gap={8} alignItems="center">
        {/* iOS는 날짜가 있을 때만 화면 안 선택기를, 없으면 오늘로 정하는 버튼을 보여 줍니다. */}
        {value && Platform.OS === 'ios' ? (
          <DateTimePicker
            testID={testID}
            value={date}
            mode="date"
            display="compact"
            // 한국어 날짜 형식으로 보입니다.
            locale="ko-KR"
            accessibilityLabel={label}
            onValueChange={(_event, picked) => onChange(toDay(picked))}
          />
        ) : (
          <Button
            testID={testID}
            variant="outline"
            // 날짜가 없으면 안내 글자가 버튼 이름입니다.
            label={value ?? '날짜 정하기'}
            // iOS는 오늘 날짜로 먼저 정해 선택기를 띄우고, Android는 선택 창을 엽니다.
            onPress={() => (Platform.OS === 'ios' ? onChange(toDay(new Date())) : pickAndroid())}
          />
        )}
        {/* 날짜가 있을 때만 지우기 버튼을 보여 줍니다. 지우면 null(미정)이 됩니다. */}
        {value ? (
          <Button
            testID={`${testID}-clear`}
            variant="outline"
            label="지우기"
            onPress={() => onChange(null)}
          />
        ) : null}
      </XStack>
      {/* accessibilityLiveRegion="polite"는 오류 문구가 나타나면 낭독기가 현재 읽던 말을 마친 뒤 읽어 줍니다. */}
      {error ? (
        <AppText size="caption" tone="danger" accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : null}
    </YStack>
  );
};
