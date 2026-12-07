import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Platform } from 'react-native';
import { XStack, YStack } from 'tamagui';
import { formatDateTime } from '@/shared/lib';
import { AppText, Touchable } from '@/shared/ui';

type DateFieldProps = { value: string; onChange: (iso: string) => void };

/** 방문 날짜와 시간 칸. iOS는 화면 안의 작은 선택기, Android는 날짜 → 시간 창을 차례로 엽니다. */
export const DateField = ({ value, onChange }: DateFieldProps) => {
  // value는 ISO 문자열이고, 선택기는 Date 객체를 받습니다.
  const date = new Date(value);

  // Android는 날짜·시간을 한 번에 고르는 선택기가 없어 명령형 API로 창을 차례로 엽니다.
  const openAndroid = () => {
    DateTimePickerAndroid.open({
      value: date,
      mode: 'date',
      // 날짜를 고르면 이어서 시간 창을 엽니다. 이름 앞 밑줄은 쓰지 않는 매개변수 표시입니다.
      onValueChange: (_event, picked) => {
        DateTimePickerAndroid.open({
          value: picked,
          mode: 'time',
          // 시간까지 고르면 합쳐진 날짜·시간을 ISO 문자열로 돌려줍니다.
          onValueChange: (_timeEvent, time) => onChange(time.toISOString()),
        });
      },
    });
  };

  return (
    <YStack gap={8}>
      <AppText size="caption" tone="muted" bold>
        날짜와 시간
      </AppText>
      {/* 플랫폼 분기입니다. iOS는 선택기를 바로 보여 주고, Android는 누르면 창이 열리는 버튼입니다. */}
      {Platform.OS === 'ios' ? (
        <XStack>
          <DateTimePicker
            testID="record-date"
            value={date}
            // 날짜와 시간을 한 선택기에서 고릅니다.
            mode="datetime"
            // compact는 한 줄짜리 작은 선택기이고, 누르면 달력이 팝업으로 뜹니다.
            display="compact"
            // 한국어 날짜 형식으로 보입니다.
            locale="ko-KR"
            accessibilityLabel="날짜와 시간"
            onValueChange={(_event, picked) => onChange(picked.toISOString())}
          />
        </XStack>
      ) : (
        <Touchable
          testID="record-date"
          onPress={openAndroid}
          // 현재 값과 "변경"을 함께 읽어 눌러서 바꿀 수 있음을 알립니다.
          accessibilityLabel={`날짜와 시간, ${formatDateTime(value)}, 변경`}
          justifyContent="center"
          borderWidth={1}
          borderColor="line"
          borderRadius={6}
          height={50}
          paddingHorizontal={14}
        >
          <AppText>{formatDateTime(value)}</AppText>
        </Touchable>
      )}
    </YStack>
  );
};
