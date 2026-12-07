// 레이블·도움말·오류를 함께 보여 주는 입력 칸입니다. 모든 폼이 이것을 씁니다.

import { useId, type ComponentProps } from 'react';
import { Input, TextArea, YStack } from 'tamagui';
import { AppText } from './typography';
import { webOnly } from './web-a11y';

type FieldProps = {
  label: string;
  error?: string;
  hint?: string;
  required?: boolean;
  multiline?: boolean;
  // `&`로 Tamagui Input의 props를 모두 받되, multiline은 우리가 따로 정의하려고 Omit으로 뺍니다.
  // ComponentProps에는 ref도 들어 있어, React Hook Form의 field.ref가 아래 `...input`으로 그대로 전달됩니다.
} & Omit<ComponentProps<typeof Input>, 'multiline'>;

export const Field = ({ label, error, hint, required, multiline, ...input }: FieldProps) => {
  // 컴포넌트도 값이라 변수에 담아 `<Control />`처럼 쓸 수 있습니다. 이름은 대문자로 시작해야 JSX가 컴포넌트로 봅니다.
  const Control = multiline ? TextArea : Input;
  // 화면 낭독기가 "제목, 필수"처럼 읽게 합니다.
  const accessibilityLabel = `${label}${required ? ', 필수' : ''}`;
  // useId는 화면마다 겹치지 않는 id를 만듭니다. 웹에서 오류 문장을 aria-describedby로 입력 칸에 잇는 데 씁니다
  // (Tamagui 3는 웹에서 accessibility*를 aria-*로 바꾸지 않아 직접 넣습니다).
  const descriptionId = useId();
  // 오류가 있으면 오류, 없으면 도움말을 설명으로 씁니다.
  const description = error ?? hint;
  return (
    <YStack gap={8}>
      {/* 눈에 보이는 레이블입니다. placeholder만으로 레이블을 대신하지 않습니다(입력하면 사라지므로). */}
      <AppText size="caption" tone="muted" bold>
        {label}
        {required ? ' (필수)' : ''}
      </AppText>
      <Control
        accessibilityLabel={accessibilityLabel}
        // 낭독기가 입력 칸 이름을 읽은 뒤 오류나 도움말을 이어서 읽습니다.
        accessibilityHint={error ?? hint}
        minHeight={multiline ? 112 : 50}
        paddingHorizontal={14}
        paddingVertical={multiline ? 12 : 0}
        // 여러 줄 입력은 글자가 위에서부터 시작하게 합니다(Android).
        textAlignVertical={multiline ? 'top' : 'center'}
        borderWidth={1}
        borderRadius={6}
        // 오류면 빨간 테두리, 아니면 평소 옅은 선이고 초점을 받으면(focus:) 진한 선입니다.
        borderColor={error ? 'danger' : 'line focus:ink'}
        backgroundColor="surface"
        color="text"
        fontSize={16}
        placeholderTextColor="muted"
        // 웹에서만 aria-* 속성을 더합니다. iOS·Android에는 빈 객체가 펼쳐져 아무것도 바뀌지 않습니다.
        {...webOnly({
          'aria-label': accessibilityLabel,
          'aria-invalid': error ? true : undefined,
          'aria-describedby': description ? descriptionId : undefined,
        })}
        // 나머지 props(값, onChangeText, ref 등)를 마지막에 펼쳐, 부르는 쪽이 필요하면 위 값을 덮어쓸 수 있게 합니다.
        {...input}
      />
      {/* 오류가 있으면 오류 문장, 없고 도움말이 있으면 도움말, 둘 다 없으면 아무것도 그리지 않습니다. */}
      {error ? (
        <AppText
          size="caption"
          tone="danger"
          // 오류가 새로 생기면 화면 낭독기가 읽던 것을 마친 뒤 알려 줍니다(Android). role="alert"는 웹·iOS용입니다.
          accessibilityLiveRegion="polite"
          accessibilityRole="alert"
          {...webOnly({ id: descriptionId })}
        >
          {error}
        </AppText>
      ) : hint ? (
        <AppText size="caption" tone="muted" {...webOnly({ id: descriptionId })}>
          {hint}
        </AppText>
      ) : null}
    </YStack>
  );
};
