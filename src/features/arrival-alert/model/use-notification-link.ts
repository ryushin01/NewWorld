import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import { useEffect, useEffectEvent, useRef } from 'react';
import { Platform } from 'react-native';

/** 앱이 만든 여행지 주소(/destination/아이디)만 엽니다. 괄호 안이 아이디로 꺼내집니다. */
const DESTINATION_URL = /^\/destination\/([\w-]+)$/;

/** 알림을 "열기"로 눌렀을 때만(다른 버튼 동작은 제외) 여행지 아이디를 꺼냅니다. */
const destinationIdOf = (response: Notifications.NotificationResponse | null) => {
  if (!response || response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER)
    return null;
  const url = response.notification.request.content.data?.url;
  // exec는 맞으면 [전체, 괄호1, …] 배열을, 아니면 null을 돌려줍니다.
  return typeof url === 'string' ? (DESTINATION_URL.exec(url)?.[1] ?? null) : null;
};

/** 도착 알림을 누르면 그 여행지 화면을 엽니다. 꺼진 앱이 알림으로 열린 경우도 처리합니다. */
export const useNotificationLink = (navigatorReady: boolean) => {
  const router = useRouter();
  // 세션과 글꼴을 불러오는 동안에는 Stack이 없어 화면을 열 수 없으므로, 준비될 때까지 아이디를 맡아 둡니다.
  const pending = useRef<string | null>(null);

  // useEffectEvent로 만든 함수는 부를 때마다 최신 navigatorReady를 읽습니다. 그래서 아래 구독 effect는
  // navigatorReady가 바뀌어도 다시 걸 필요가 없습니다(예전에는 ref에 따로 복사해 두었음).
  const open = useEffectEvent((id: string) => {
    // 템플릿 문자열 `/destination/${id}`는 Expo Router의 타입 있는 경로(typedRoutes)와 맞아 타입 단언이 필요 없습니다.
    if (navigatorReady) router.push(`/destination/${id}`);
    else pending.current = id;
  });

  useEffect(() => {
    // 웹(데모)에는 도착 알림이 없고, 구독하면 expo-notifications가 "지원하지 않음" 경고만 내므로 건너뜁니다.
    if (Platform.OS === 'web') return;
    // 꺼진 앱이 알림으로 열렸으면 그 알림이 여기 남아 있습니다. 한 번 처리하면 지워 다시 열지 않습니다.
    Notifications.getLastNotificationResponseAsync()
      .then((response) => {
        const id = destinationIdOf(response);
        if (id) open(id);
        return Notifications.clearLastNotificationResponseAsync();
      })
      .catch(() => undefined);
    // 앱이 켜져 있을 때 알림을 누른 경우입니다.
    const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
      const id = destinationIdOf(response);
      if (id) open(id);
    });
    return () => subscription.remove();
  }, []);

  // 화면이 준비되면 맡아 둔 아이디로 엽니다.
  useEffect(() => {
    if (!navigatorReady || !pending.current) return;
    const id = pending.current;
    pending.current = null;
    router.push(`/destination/${id}`);
  }, [navigatorReady, router]);
};
