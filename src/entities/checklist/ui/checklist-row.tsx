import { View, XStack } from 'tamagui';
import type { ChecklistItem } from '@/shared/api';
import { AppIcon, AppText, Touchable, Check, Trash2 } from '@/shared/ui';

type ChecklistRowProps = {
  item: ChecklistItem;
  onToggle: () => void;
  onRemove: () => void;
};

/** 체크리스트 한 줄. 줄 전체가 체크 상자이고, 오른쪽에 지우기 버튼이 따로 있습니다(누를 수 있는 것을 겹치지 않음). */
export const ChecklistRow = ({ item, onToggle, onRemove }: ChecklistRowProps) => (
  <XStack alignItems="center" paddingLeft={20} paddingRight={8}>
    <Touchable
      testID={`checklist-item-${item.title}`}
      flex={1}
      onPress={onToggle}
      // 화면 낭독기가 "체크 상자, 선택됨"처럼 읽도록 역할과 상태를 줍니다.
      accessibilityRole="checkbox"
      accessibilityLabel={item.title}
      accessibilityState={{ checked: item.checked }}
      paddingVertical={12}
    >
      <XStack alignItems="center" gap={12}>
        <View
          width={24}
          height={24}
          borderRadius={6}
          borderWidth={2}
          borderColor={item.checked ? 'ink' : 'muted'}
          backgroundColor={item.checked ? 'ink' : 'surface'}
          alignItems="center"
          justifyContent="center"
        >
          {item.checked ? <AppIcon icon={Check} size={16} color="surface" strokeWidth={3} /> : null}
        </View>
        <AppText
          flex={1}
          tone={item.checked ? 'muted' : 'default'}
          // 챙긴 항목은 색 말고도 가운뎃줄로 구분합니다(색만으로 정보를 전하지 않음).
          textDecorationLine={item.checked ? 'line-through' : 'none'}
        >
          {item.title}
        </AppText>
      </XStack>
    </Touchable>
    <Touchable
      testID={`checklist-remove-${item.title}`}
      onPress={onRemove}
      accessibilityLabel={`${item.title} 삭제`}
      alignItems="center"
      justifyContent="center"
    >
      <AppIcon icon={Trash2} size={18} color="muted" strokeWidth={1.75} />
    </Touchable>
  </XStack>
);
