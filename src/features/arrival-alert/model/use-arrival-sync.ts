import { useEffect, useMemo } from 'react';
import { AppState } from 'react-native';
import { useCheckins } from '@/entities/checkin';
import { syncArrivalRegions } from './settings';

/** 인증 목록이 바뀌거나 앱으로 돌아오면 지켜볼 지역을 다시 고릅니다. 로그인한 화면에서만 씁니다. */
export const useArrivalSync = () => {
  // 현장 인증(스탬프) 목록 쿼리입니다.
  const checkins = useCheckins();
  // 인증한 여행지 id 모음. 목록이 바뀔 때만 새 Set을 만들어, 아래 effect가 렌더마다 다시 돌지 않게 합니다.
  const checkedIds = useMemo(
    () => new Set((checkins.data ?? []).map((item) => item.catalogId)),
    [checkins.data],
  );
  // 인증 목록을 성공적으로 받았는지입니다.
  const ready = checkins.isSuccess;

  useEffect(() => {
    // 목록을 받기 전에 빈 목록으로 등록하면 이미 인증한 곳까지 지켜보게 되므로 기다립니다.
    if (!ready) return;
    // 처음 열리거나 인증 목록이 바뀔 때 한 번 다시 고릅니다. 실패해도 화면에는 영향이 없어 오류를 무시합니다.
    syncArrivalRegions(checkedIds).catch(() => undefined);
    const subscription = AppState.addEventListener('change', (state) => {
      // 앱이 다시 앞으로 오면(그사이 위치가 바뀌었을 수 있음) 지역을 다시 고릅니다.
      if (state === 'active') syncArrivalRegions(checkedIds).catch(() => undefined);
    });
    // 정리 함수: 목록이 바뀌거나 화면이 사라질 때 이전 리스너를 떼어 중복 등록을 막습니다.
    return () => subscription.remove();
    // 의존성: 인증 목록이나 준비 상태가 바뀔 때만 effect가 다시 실행됩니다.
  }, [checkedIds, ready]);

  // 알림 스위치도 같은 목록을 쓰도록 돌려줍니다.
  return checkedIds;
};
