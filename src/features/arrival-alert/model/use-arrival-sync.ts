import { useEffect, useMemo } from 'react';
import { AppState } from 'react-native';
import { useCheckins } from '@/entities/checkin';
import { syncArrivalRegions } from './settings';

/** 인증 목록이 바뀌거나 앱으로 돌아오면 지켜볼 지역을 다시 고릅니다. 로그인한 화면에서만 씁니다. */
export const useArrivalSync = () => {
  const checkins = useCheckins();
  // 인증한 여행지 id 모음. 목록이 바뀔 때만 새 Set을 만들어, 아래 effect가 렌더마다 다시 돌지 않게 합니다.
  const checkedIds = useMemo(
    () => new Set((checkins.data ?? []).map((item) => item.catalogId)),
    [checkins.data],
  );
  const ready = checkins.isSuccess;

  useEffect(() => {
    // 목록을 받기 전에 빈 목록으로 등록하면 이미 인증한 곳까지 지켜보게 되므로 기다립니다.
    if (!ready) return;
    syncArrivalRegions(checkedIds).catch(() => undefined);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') syncArrivalRegions(checkedIds).catch(() => undefined);
    });
    return () => subscription.remove();
  }, [checkedIds, ready]);

  return checkedIds;
};
