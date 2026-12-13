// 고르는 칩(Chip), 보여 주기만 하는 태그(Tag), 태그를 하나씩 넣는 입력(TagInput)입니다.

import { useState } from 'react';
import { XStack, YStack } from 'tamagui';
import { withParticle } from '../lib/hangul';
import { Field } from './field';
import { Touchable } from './pressable';
import { AppText } from './typography';
import { AppIcon } from './icon';
import { X } from './icons';

type ChipProps = {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  testID?: string;
};

/** 여러 칩 중 하나를 고르는 라디오 버튼처럼 동작합니다. 감싼 쪽에 accessibilityRole="radiogroup"을 둡니다. */
export const Chip = ({ label, selected, onPress, testID }: ChipProps) => (
  <Touchable
    testID={testID}
    onPress={onPress}
    accessibilityLabel={label}
    accessibilityRole="radio"
    // iOS는 selected, 웹 radio는 aria-checked(checked)를 읽어 둘 다 넣습니다.
    accessibilityState={{ selected: !!selected, checked: !!selected }}
    paddingHorizontal={14}
    borderRadius={22}
    borderWidth={1}
    // 고른 칩은 진한 바탕에 반전 글자, 안 고른 칩은 옅은 테두리입니다.
    borderColor={selected ? 'ink' : 'line'}
    backgroundColor={selected ? 'ink' : 'surface'}
    alignItems="center"
    justifyContent="center"
  >
    <AppText size="caption" bold={selected} tone={selected ? 'inverse' : 'default'}>
      {label}
    </AppText>
  </Touchable>
);

/** onRemove가 있으면 지우는 X 버튼을 붙입니다. 버튼이 있으면 높이를 44로 늘려 누르기 쉽게 합니다. */
export const Tag = ({ label, onRemove }: { label: string; onRemove?: () => void }) => (
  <XStack
    backgroundColor="brandSoft"
    borderRadius={6}
    paddingLeft={10}
    paddingRight={onRemove ? 0 : 10}
    minHeight={onRemove ? 44 : 28}
    alignItems="center"
  >
    <AppText size="caption" tone="ink">
      {label}
    </AppText>
    {onRemove ? (
      <Touchable
        onPress={onRemove}
        // 아이콘만 있는 버튼이라 무엇을 지우는지 이름으로 알려 줍니다.
        accessibilityLabel={`${label} 삭제`}
        alignItems="center"
        justifyContent="center"
      >
        <AppIcon icon={X} size={14} color="ink" />
      </Touchable>
    ) : null}
  </XStack>
);

type TagInputProps = {
  label: string;
  placeholder: string;
  value: string[];
  onChange: (next: string[]) => void;
  testID?: string;
  // 눌러서 바로 추가할 수 있는 최근 값
  suggestions?: string[];
  // 넣을 수 있는 개수. 다 차면 입력 칸을 막고 안내합니다.
  maxItems?: number;
  // 값 하나의 글자 수
  maxLength?: number;
  // 저장할 때 검사에서 걸린 이유(예: 이전에 저장한 너무 긴 태그)
  error?: string;
};

/** 완료 키를 누르거나 칸을 떠나면 친 글자를 값 하나로 추가합니다. */
export const TagInput = ({
  label,
  placeholder,
  value,
  onChange,
  testID,
  suggestions = [],
  maxItems,
  maxLength,
  error,
}: TagInputProps) => {
  // 아직 추가하지 않은, 입력 칸에 친 글자입니다.
  const [draft, setDraft] = useState('');
  // 개수 상한이 있고 이미 다 찼는지입니다.
  const full = maxItems !== undefined && value.length >= maxItems;
  // 추천 값은 입력 칸을 거치지 않으므로 글자 수 상한을 넘는 값은 보여 주지 않습니다. 이미 넣은 값도 뺍니다.
  const remaining = full
    ? []
    : suggestions
        .filter((item) => !value.includes(item) && (!maxLength || item.length <= maxLength))
        .slice(0, 6);
  const commit = () => {
    // 앞뒤 공백을 뺀 글자를 값 하나로 만듭니다.
    const next = draft.trim();
    // 빈 글자, 가득 참, 이미 있는 값은 더하지 않습니다. 배열을 고치지 않고 `[...value, next]`로 새 배열을 만들어야
    // React가 바뀐 것을 알아챕니다(불변성).
    if (next && !full && !value.includes(next)) onChange([...value, next]);
    // 추가했든 걸렀든 입력 칸은 비웁니다.
    setDraft('');
  };
  return (
    <YStack gap={8}>
      <Field
        testID={testID}
        label={label}
        placeholder={placeholder}
        hint={
          full
            ? `${withParticle(label, '은/는')} ${maxItems}개까지 넣을 수 있습니다.`
            : '입력 후 완료 키를 누르면 추가됩니다.'
        }
        disabled={full}
        maxLength={maxLength}
        error={error}
        value={draft}
        onChangeText={setDraft}
        onSubmitEditing={commit}
        // 칸을 떠날 때도 추가해, 완료 키를 누르지 않고 저장해도 친 글자를 잃지 않습니다.
        onBlur={commit}
        // 완료 키를 눌러도 키보드가 닫히지 않아 이어서 여러 개를 칠 수 있습니다.
        submitBehavior="submit"
        returnKeyType="done"
      />
      {value.length > 0 ? (
        <XStack flexWrap="wrap" gap={8}>
          {value.map((item) => (
            <Tag
              key={item}
              label={item}
              // filter로 그 값만 뺀 새 배열을 넘깁니다.
              onRemove={() => onChange(value.filter((other) => other !== item))}
            />
          ))}
        </XStack>
      ) : null}
      {remaining.length > 0 ? (
        <XStack flexWrap="wrap" gap={8}>
          {remaining.map((item) => (
            <Touchable
              key={item}
              testID={`suggestion-${item}`}
              onPress={() => onChange([...value, item])}
              accessibilityLabel={`${label}에 ${item} 추가`}
              paddingHorizontal={12}
              borderRadius={22}
              borderWidth={1}
              borderColor="line"
              alignItems="center"
              justifyContent="center"
            >
              <AppText size="caption" tone="muted">
                + {item}
              </AppText>
            </Touchable>
          ))}
        </XStack>
      ) : null}
    </YStack>
  );
};
