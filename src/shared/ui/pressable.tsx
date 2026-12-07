// 눌리는 모든 요소의 바탕인 Touchable입니다. 버튼·줄·칩이 모두 이것을 씁니다.
// iOS·Android는 Tamagui View 그대로, 웹은 키보드와 화면 낭독기를 위한 처리를 더한 버전을 씁니다.

// `import type`은 타입만 가져와, 번들에는 아무 코드도 남기지 않습니다.
import type { KeyboardEvent } from 'react';
import { Platform } from 'react-native';
import { styled, View, type GetProps } from 'tamagui';
import { toAriaProps, toAriaRole } from './web-a11y';

/** styled(기본 컴포넌트, 기본 스타일)는 Tamagui가 스타일을 미리 정해 둔 새 컴포넌트를 만드는 방법입니다. */
const NativeTouchable = styled(View, {
  name: 'Touchable',
  // 터치 영역 44pt 이상(Apple HIG·WCAG 2.5.8 권장)을 늘 보장합니다.
  minHeight: 44,
  minWidth: 44,
  // iOS·Android 화면 낭독기가 이 요소를 하나의 버튼으로 읽게 합니다.
  accessible: true,
  accessibilityRole: 'button',
  // Tamagui 3의 상태 문법: 평소 1, 누르는 동안 0.6으로 살짝 흐려져 눌린 것을 보여 줍니다.
  opacity: '1 press:0.6',
});

const WebTouchableFrame = styled(View, {
  name: 'Touchable',
  minHeight: 44,
  minWidth: 44,
  opacity: '1 press:0.6',
  // 키보드 초점 표시. `focus-visible:2`는 키보드로 왔을 때만 2px 외곽선을 그려, 마우스 클릭 때는 보이지 않습니다.
  // outlineOffset으로 바탕과 2px 띄워 버튼 색과 상관없이 보입니다.
  outlineStyle: 'solid',
  outlineColor: 'ink',
  outlineOffset: 2,
  outlineWidth: '0 focus-visible:2',
});

/** GetProps는 Tamagui 컴포넌트가 받는 props 타입을 꺼냅니다. */
type TouchableProps = GetProps<typeof NativeTouchable>;

/**
 * 웹: 버튼 역할과 이름·상태를 ARIA로 알리고(web-a11y.ts), Tab으로 초점을 받아 Enter·Space로 누릅니다.
 * react-native-web의 Pressable처럼 div에 role을 붙여, 브라우저 기본 버튼 모양 없이 지금 스타일을 그대로 씁니다.
 * React 19부터 ref는 일반 prop이라, 받은 ref도 `...props`에 담겨 그대로 아래 요소에 붙습니다(forwardRef가 필요 없음).
 */
const WebTouchable = ({ accessibilityRole = 'button', onPress, ...props }: TouchableProps) => {
  const role = toAriaRole(accessibilityRole);
  const onKeyDown = (event: KeyboardEvent) => {
    if (!onPress || props.disabled) return;
    // 버튼은 Enter와 Space로, 링크는 Enter로만 누릅니다(브라우저 기본 동작과 같게).
    if (event.key !== 'Enter' && (event.key !== ' ' || role === 'link')) return;
    // Space가 화면을 스크롤하지 않게 하고(preventDefault), 안에 든 버튼을 누르면 바깥 줄까지 눌리지 않게 합니다(stopPropagation).
    event.preventDefault();
    event.stopPropagation();
    // onPress는 터치 이벤트 타입을 받도록 정해져 있습니다. 앱의 onPress는 이벤트를 쓰지 않아 키보드 이벤트를 그대로 넘깁니다.
    onPress(event as never);
  };
  return (
    <WebTouchableFrame
      // accessibility* 속성을 role·aria-*로 바꾼 나머지 props를 펼쳐 넣습니다.
      {...toAriaProps({ accessibilityRole, ...props })}
      onPress={onPress}
      // div는 원래 Tab으로 갈 수 없어, tabIndex 0으로 문서 순서대로 초점을 받게 합니다.
      tabIndex={0}
      cursor={onPress ? 'pointer' : undefined}
      onKeyDown={onKeyDown}
    />
  );
};

/** 플랫폼에 따라 한 번만 고릅니다(모듈을 불러올 때). 두 구현의 사용법이 같아 같은 타입으로 내보냅니다. */
export const Touchable = (
  Platform.OS === 'web' ? WebTouchable : NativeTouchable
) as typeof NativeTouchable;
