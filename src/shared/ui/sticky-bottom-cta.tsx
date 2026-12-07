import type { ComponentProps } from 'react';
import { KeyboardStickyView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BottomCta } from './button';

/** 입력 중에도 누를 수 있도록 키보드 바로 위에 붙는 하단 버튼입니다. */
export const StickyBottomCta = (props: ComponentProps<typeof BottomCta>) => {
  const { bottom } = useSafeAreaInsets();
  return (
    // 키보드가 열리면 BottomCta가 이미 비워 둔 홈 표시줄 높이(bottom)만큼 덜 올라가, 키보드와 사이가 뜨지 않습니다.
    <KeyboardStickyView offset={{ closed: 0, opened: bottom }}>
      <BottomCta {...props} />
    </KeyboardStickyView>
  );
};
