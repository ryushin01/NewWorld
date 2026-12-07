import { View } from 'tamagui';
import type { PlaceKind } from '@/shared/api';
import { AppText } from '@/shared/ui';
import { KIND_META } from '../model/kind';

/** 장소 분류 이름표('실존 유적', '환상 세계'). 색 이름은 KIND_META에서 가져옵니다. */
export const KindBadge = ({ kind }: { kind: PlaceKind }) => {
  const meta = KIND_META[kind];
  return (
    <View
      backgroundColor={meta.background}
      paddingHorizontal={8}
      paddingVertical={2}
      borderRadius={4}
      // 부모가 늘여도 글자 길이만큼만 차지합니다.
      alignSelf="flex-start"
    >
      <AppText size="caption" bold color={meta.text}>
        {meta.label}
      </AppText>
    </View>
  );
};
