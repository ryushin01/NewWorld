// 지역에 들어왔을 때 알림을 띄우는 부분입니다. 같은 곳 알림이 반복되지 않게 보낸 시각을 기기에 남깁니다.

import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { findDestination } from '@/entities/destination';
import { isRecord, parseStoredJson, storageAdapter } from '@/shared/lib';

// 여행지별로 마지막에 알린 시각을 기기에 남기는 저장소 열쇠입니다.
const NOTIFIED_KEY = 'newworld.arrival.notified';
// Android 알림 채널 id입니다. 사용자가 설정에서 이 채널만 끌 수 있습니다.
export const ARRIVAL_CHANNEL = 'arrival';
/** 경계를 오가며 같은 곳 알림이 반복되지 않도록 12시간 동안은 다시 알리지 않습니다. */
export const QUIET_MS = 12 * 60 * 60 * 1000;

/** 여행지 id → 마지막으로 알린 시각(밀리초). 저장값이 깨졌으면 빈 객체로 시작합니다. */
const readNotified = (): Record<string, number> => {
  const value = parseStoredJson(storageAdapter.getItem(NOTIFIED_KEY));
  if (!isRecord(value)) return {};
  // 시각이 숫자인 항목만 씁니다. 화살표 함수의 `entry is [string, number]`는 filter 뒤의 타입을 좁히는 타입 가드입니다.
  return Object.fromEntries(
    Object.entries(value).filter(
      (entry): entry is [string, number] => typeof entry[1] === 'number',
    ),
  );
};

/** 알림의 제목·본문과, 알림을 눌렀을 때 열 화면 주소(data.url)를 만듭니다. */
export const arrivalMessage = (id: string) => {
  const destination = findDestination(id);
  if (!destination) return null;
  return {
    title: `${destination.name} 근처에 왔어요`,
    body:
      destination.realm === 'fantasy'
        ? '현실의 연고지에 도착했습니다. 현장 인증으로 여권에 스탬프를 찍어 보세요.'
        : '현장 인증으로 여행 여권에 스탬프를 찍어 보세요.',
    data: { url: `/destination/${destination.id}` },
  };
};

/** 지역에 들어오면 알림을 띄웁니다. 알림을 보냈으면 true입니다. now는 테스트가 시각을 정할 수 있게 받습니다. */
export const notifyArrival = async (id: string, now = Date.now()) => {
  const message = arrivalMessage(id);
  // 카탈로그에 없는 여행지면 알릴 것이 없습니다.
  if (!message) return false;
  const notified = readNotified();
  // 마지막 알림이 12시간 안이면 알리지 않습니다.
  if (now - (notified[id] ?? 0) < QUIET_MS) return false;
  // 거의 동시에 들어온 이벤트가 둘 다 알리지 않도록 보내기 전에 먼저 기록합니다. `[id]: now`는 계산한 열쇠로 값을 넣는 문법입니다.
  storageAdapter.setItem(NOTIFIED_KEY, JSON.stringify({ ...notified, [id]: now }));
  try {
    // 알림을 예약합니다. content는 제목·본문·data(눌렀을 때 열 주소)입니다.
    await Notifications.scheduleNotificationAsync({
      content: message,
      // Android는 사용자가 설정에서 도착 알림만 따로 끌 수 있도록 전용 채널로 보냅니다. null은 "지금 바로"입니다.
      trigger: Platform.OS === 'android' ? { channelId: ARRIVAL_CHANNEL } : null,
    });
    // 알림이 뜨지 않았으면 다음 도착 때 다시 알릴 수 있도록 이 여행지의 기록만 되돌립니다.
    // 그사이 다른 여행지가 남긴 기록은 지우지 않도록 저장값을 다시 읽습니다.
  } catch (error) {
    const current = readNotified();
    if (current[id] === now) {
      const previous = notified[id];
      if (previous === undefined) delete current[id];
      else current[id] = previous;
      storageAdapter.setItem(NOTIFIED_KEY, JSON.stringify(current));
    }
    // 기록을 되돌린 뒤, 부른 쪽이 오류를 처리하도록 다시 던집니다.
    throw error;
  }
  return true;
};
