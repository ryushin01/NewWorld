// OS가 앱을 깨워 부르는 백그라운드 작업(지역 출입)과 알림 표시 방식을 정의합니다.

import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';
import { notifyArrival } from './arrival';
import { ARRIVAL_TASK, REFRESH_REGION_ID } from './regions';
import { isArrivalAlertEnabled, stopRegions, syncArrivalRegions } from './settings';

// 다른 모듈이 작업 이름을 이 파일에서 가져다 쓸 수 있게 다시 내보냅니다.
export { ARRIVAL_TASK };

/** 지역 출입 이벤트가 작업에 넘겨 주는 데이터입니다. */
type GeofenceData = {
  eventType: Location.GeofencingEventType;
  region: Location.LocationRegion;
};

// 백그라운드에서 앱이 깨어날 때도 등록되도록 모듈을 불러오는 순간 정의합니다(루트 레이아웃에서 불러옴).
// 개발 중 빠른 새로 고침으로 두 번 불려도 한 번만 정의합니다.
if (!TaskManager.isTaskDefined(ARRIVAL_TASK)) {
  // 작업 이름에 실행할 함수를 연결합니다. OS가 지역 출입 때 이 함수를 부릅니다.
  TaskManager.defineTask<GeofenceData>(ARRIVAL_TASK, async ({ data, error }) => {
    // 이벤트가 난 지역(여행지 id)입니다.
    const id = data?.region.identifier;
    // 오류이거나 어느 지역인지 모르면 할 일이 없습니다. 여기서 확인한 뒤로는 id가 문자열로 좁혀집니다.
    if (error || !data || !id) return;
    // 꺼진 뒤에 남은 지역(멈추기 실패, 꺼지는 중에 등록된 경우)은 알리지 않고 멈춥니다.
    if (!isArrivalAlertEnabled()) {
      await stopRegions().catch(() => undefined);
      return;
    }
    const { eventType } = data;
    // 갱신용 특수 지역은 알림 대상이 아니라 "멀리 이동했는가"를 알려 주는 용도입니다.
    if (id === REFRESH_REGION_ID) {
      // 멀리 이동했으므로 새 위치에서 가까운 여행지로 다시 고릅니다.
      if (eventType === Location.GeofencingEventType.Exit) await syncArrivalRegions();
      return;
    }
    // 지역에 들어올 때만 알립니다(나갈 때는 무시).
    if (eventType === Location.GeofencingEventType.Enter) await notifyArrival(id);
  });
}

// 앱을 쓰는 중에 알림이 와도 배너로 보여 줍니다(기본값은 앱이 앞에 있으면 보여 주지 않음).
// 웹(데모)에는 도착 알림이 없고, 정해도 expo-notifications가 "지원하지 않음" 경고만 내므로 건너뜁니다.
if (Platform.OS !== 'web')
  Notifications.setNotificationHandler({
    // 알림이 도착할 때마다 불려, 어떻게 보여 줄지 돌려줍니다.
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      // 소리와 앱 아이콘 배지 숫자는 쓰지 않습니다.
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
