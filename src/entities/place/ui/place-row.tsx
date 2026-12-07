import type { Place, PlaceKind } from '@/shared/api';
import { AppIcon, ListRow, Landmark, Sparkles } from '@/shared/ui';

/** 실존은 신전 기둥, 환상은 반짝임 아이콘입니다. */
export const KindIcon = ({ kind, size = 22 }: { kind: PlaceKind; size?: number }) =>
  kind === 'real' ? (
    <AppIcon icon={Landmark} size={size} color="brandText" strokeWidth={1.75} />
  ) : (
    <AppIcon icon={Sparkles} size={size} color="fantasyText" strokeWidth={1.75} />
  );

/** 장소 목록의 한 줄. 공용 ListRow에 장소 정보를 채워 넣습니다. */
export const PlaceRow = ({ place, onPress }: { place: Place; onPress: () => void }) => (
  <ListRow
    testID={`place-row-${place.id}`}
    title={place.name}
    subtitle={`${place.kind === 'real' ? '실존' : '환상'} · 기록 ${place.recordCount}건 · ${place.address || '주소 없음'}`}
    icon={<KindIcon kind={place.kind} />}
    chevron
    onPress={onPress}
  />
);
