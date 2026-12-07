import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

/** 날짜만 비교하려고 '2026-11-16' 같은 열쇠를 만듭니다. getMonth는 0부터라 1을 더합니다. */
const dayKey = (date: Date) => `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;

/** 다음 자정까지 남은 밀리초. 1초를 더해 자정 바로 전에 깨어나는 일을 막습니다. */
const untilMidnight = () => {
  const now = new Date();
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return next.getTime() - now.getTime() + 1000;
};

/**
 * 오늘 날짜(기기 시간대). 화면을 켠 채 자정이 지나거나, 다음 날 앱으로 돌아오면 새 날짜를 돌려줍니다.
 * 같은 날에는 같은 Date 객체를 유지해 이 값을 쓰는 useMemo가 다시 계산하지 않습니다.
 */
export const useToday = () => {
  // 함수를 넘기면(지연 초기화) 처음 한 번만 실행됩니다.
  const [today, setToday] = useState(() => new Date());
  const key = dayKey(today);

  // 날짜가 바뀔 때마다 타이머와 구독을 새로 겁니다(의존성 배열의 key).
  useEffect(() => {
    const refresh = () => {
      const now = new Date();
      // 날짜가 같으면 setToday를 부르지 않아 다시 그리지 않습니다.
      if (dayKey(now) !== key) setToday(now);
    };
    const timer = setTimeout(refresh, untilMidnight());
    // 앱이 백그라운드에 있는 동안은 타이머가 멈출 수 있어, 앱으로 돌아올 때(active)도 확인합니다.
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    // 정리 함수: 화면을 떠나거나 key가 바뀌면 이전 타이머와 구독을 없앱니다.
    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, [key]);

  return today;
};
