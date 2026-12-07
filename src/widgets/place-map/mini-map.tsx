import type { LatLng } from 'react-native-maps';
import type { PlaceKind } from '@/shared/api';
import { AppMapView } from '@/shared/ui';
import { PlaceMarker } from './place-marker';

type MiniMapProps = { coordinate: LatLng; kind: PlaceKind; delta: number };

/**
 * 상세 화면 위쪽의 작은 지도. 보기만 하는 그림이라 손가락 조작을 모두 끕니다.
 * delta는 보이는 범위(위도·경도 폭)로, 작을수록 확대됩니다.
 */
export const MiniMap = ({ coordinate, kind, delta }: MiniMapProps) => (
  <AppMapView
    style={{ flex: 1 }}
    // liteMode: Android에서 움직이지 않는 지도 이미지로 그려 목록·상세 화면을 가볍게 합니다.
    liteMode
    // pointerEvents="none": 지도가 터치를 받지 않아 화면 스크롤을 방해하지 않습니다.
    pointerEvents="none"
    scrollEnabled={false}
    zoomEnabled={false}
    rotateEnabled={false}
    pitchEnabled={false}
    region={{ ...coordinate, latitudeDelta: delta, longitudeDelta: delta }}
  >
    <PlaceMarker coordinate={coordinate} kind={kind} />
  </AppMapView>
);
