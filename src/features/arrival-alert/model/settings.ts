// 도착 알림을 켜고 끄고, 지켜볼 지역을 다시 등록하는 곳입니다.

import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';
import { DESTINATIONS } from '@/entities/destination';
import { isRecord, parseStoredJson, storageAdapter } from '@/shared/lib';
import { ARRIVAL_CHANNEL } from './arrival';
import { ARRIVAL_TASK, pickRegions } from './regions';

const ENABLED_KEY = 'newworld.arrival.enabled';
/** 백그라운드 작업은 화면의 데이터를 쓸 수 없어, 마지막으로 받은 인증 목록을 기기에 남겨 둡니다. */
const CHECKED_KEY = 'newworld.arrival.checked';

/** 마지막으로 남겨 둔 인증 목록을 읽습니다. 저장값이 깨졌으면 빈 목록입니다. */
const readChecked = (): Set<string> => {
  const value = parseStoredJson(storageAdapter.getItem(CHECKED_KEY));
  // 저장값이 배열이 아니면 빈 목록으로 봅니다.
  return new Set(Array.isArray(value) ? value.filter((id) => typeof id === 'string') : []);
};

/**
 * 켜고 끌 때마다 바뀌는 번호입니다. 위치를 기다리던 이전 동기화(예: 로그아웃한 계정)가
 * 그 사이 다시 켠 다른 계정의 지역을 덮어쓰지 않도록, 등록 직전에 같은 번호인지 확인합니다.
 */
let generation = 0;

/** 켜짐 여부는 기기 저장소의 '1' 한 글자로 기억합니다. */
export const isArrivalAlertEnabled = () => storageAdapter.getItem(ENABLED_KEY) === '1';

/** 켜기의 결과. 실패 이유마다 다른 안내를 보여 주려고 글자 유니언으로 나눕니다. */
export type EnableResult =
  | 'enabled'
  | 'location-denied'
  | 'background-denied'
  | 'notification-denied'
  // 지역 감시를 지원하지 않는 기기(일부 시뮬레이터 등)
  | 'unavailable';

/** 지역 감시를 쓸 수 없는 기기가 던지는 오류 코드인지 봅니다. */
const isGeofencingUnavailable = (error: unknown) =>
  isRecord(error) && error.code === 'ERR_GEOFENCING_UNAVAILABLE';

/** 위치(사용 중 → 항상)와 알림 권한을 차례로 받고 지역을 등록합니다. 하나라도 거절하면 그 이유를 돌려줍니다. */
export const enableArrivalAlert = async (
  checkedIds: ReadonlySet<string>,
): Promise<EnableResult> => {
  // '항상 허용'은 '사용 중 허용'을 먼저 받아야 물을 수 있습니다(iOS·Android 규칙).
  const foreground = await Location.requestForegroundPermissionsAsync();
  // 사용 중 허용도 받지 못하면 더 진행하지 않습니다.
  if (!foreground.granted) return 'location-denied';
  const background = await Location.requestBackgroundPermissionsAsync();
  // '항상 허용'이 아니면 앱을 닫았을 때 알릴 수 없습니다.
  if (!background.granted) return 'background-denied';
  // Android 13 이상은 채널이 있어야 알림 권한 창이 뜹니다.
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(ARRIVAL_CHANNEL, {
      // 설정 화면에 보이는 알림 채널 이름입니다.
      name: '여행지 도착',
      importance: AndroidImportance.DEFAULT,
    });
  }
  const notification = await Notifications.requestPermissionsAsync();
  // 알림 권한이 없으면 알릴 방법이 없습니다.
  if (!notification.granted) return 'notification-denied';
  // 새로 켜는 것이므로 번호를 올려 이전 동기화를 무효로 합니다.
  generation += 1;
  // 켜짐 표시를 먼저 남기고 지역을 등록합니다.
  storageAdapter.setItem(ENABLED_KEY, '1');
  try {
    await syncArrivalRegions(checkedIds);
    // 지역을 등록하지 못했으면 다음 실행 때 켜진 것처럼 보이지 않도록 되돌립니다.
  } catch (error) {
    // 되돌리는 중의 오류는 무시하고 원래 오류를 우선합니다.
    await disableArrivalAlert().catch(() => undefined);
    // 이 기기가 지역 감시를 지원하지 않으면 오류 대신 결과 값으로 알립니다.
    if (isGeofencingUnavailable(error)) return 'unavailable';
    throw error;
  }
  return 'enabled';
};

/** 등록된 감시가 있을 때만 멈춥니다. 확인이 실패하면 없는 것으로 봅니다. */
export const stopRegions = async () => {
  if (await Location.hasStartedGeofencingAsync(ARRIVAL_TASK).catch(() => false)) {
    await Location.stopGeofencingAsync(ARRIVAL_TASK);
  }
};

/** 끄면서 남겨 둔 인증 목록과 등록된 지역 감시도 함께 지웁니다. 번호를 올려 진행 중이던 동기화를 무효로 만듭니다. */
export const disableArrivalAlert = async () => {
  generation += 1;
  storageAdapter.removeItem(ENABLED_KEY);
  storageAdapter.removeItem(CHECKED_KEY);
  await stopRegions();
};

/** 켜져 있으면 지금 위치에서 가까운 미인증 여행지로 지역을 다시 고릅니다. '항상' 권한이 사라졌으면 설정도 끕니다. */
export const syncArrivalRegions = async (checkedIds?: ReadonlySet<string>) => {
  // 꺼져 있으면 아무것도 하지 않습니다.
  if (!isArrivalAlertEnabled()) return;
  // 시작할 때의 번호를 기억해, 아래에서 기다리는 사이 바뀌었는지 봅니다.
  const started = generation;
  // 화면에서 부를 때는 받은 인증 목록을 남기고, 백그라운드에서 부를 때는 남겨 둔 목록을 씁니다.
  if (checkedIds) storageAdapter.setItem(CHECKED_KEY, JSON.stringify([...checkedIds]));
  const checked = checkedIds ?? readChecked();
  // '항상' 위치 권한이 남아 있는지 확인만 합니다(권한 창은 띄우지 않음).
  const { granted } = await Location.getBackgroundPermissionsAsync();
  // '항상' 위치 권한이 사라졌으면 알림을 받을 수 없으므로 설정을 끕니다.
  if (!granted) {
    await disableArrivalAlert();
    return;
  }
  // 30분 안의 마지막 위치가 있으면 그것을, 없으면 정확도를 낮춰 빨리 새 위치를 받습니다.
  const position =
    (await Location.getLastKnownPositionAsync({ maxAge: 30 * 60 * 1000 })) ??
    (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low }).catch(() => null));
  // 위치를 얻지 못하면 이번에는 지역을 등록하지 않습니다.
  if (!position) return;
  // 위치를 기다리는 사이 꺼졌거나 다시 켜졌으면(다른 계정일 수 있음) 이 동기화는 버립니다.
  if (!isArrivalAlertEnabled() || started !== generation) return;
  // 미인증 여행지 중 가까운 곳과 위치 갱신용 지역을 고릅니다.
  const regions = pickRegions(DESTINATIONS, checked, position.coords);
  // 모두 인증했으면 지켜볼 곳이 없으므로 등록만 멈추고 설정은 그대로 둡니다.
  if (regions.length === 0) {
    await stopRegions();
    return;
  }
  // OS에 지역 목록을 등록하면, 출입할 때 ARRIVAL_TASK가 앱을 깨워 부릅니다.
  await Location.startGeofencingAsync(ARRIVAL_TASK, regions);
};
