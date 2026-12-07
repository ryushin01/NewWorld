// TanStack Query 설정과, 앱 상태·네트워크를 쿼리·동기화에 잇는 곳입니다.

import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import NetInfo from '@react-native-community/netinfo';
import { focusManager, onlineManager, QueryClient } from '@tanstack/react-query';
import type { PersistQueryClientOptions } from '@tanstack/react-query-persist-client';
import { AppState, Platform, type AppStateStatus } from 'react-native';
import { QUERY_ROOTS, sync } from '@/shared/api';
import { storageAdapter } from '@/shared/lib';

const DAY = 24 * 60 * 60 * 1000;
const RETRY_INTERVAL = 60 * 1000;

export const queryClient = new QueryClient({
  defaultOptions: {
    // 조회 함수가 끊긴 상태를 직접 처리해 마지막 값을 돌려주므로(offline-backend), 연결이 없어도 멈추지 않게 networkMode를 always로 둡니다.
    // staleTime 30초: 그동안은 같은 데이터를 다시 받지 않습니다. gcTime 7일: 쓰지 않는 캐시도 7일 동안 남깁니다.
    queries: { staleTime: 30 * 1000, gcTime: 7 * DAY, retry: 2, networkMode: 'always' },
    mutations: { networkMode: 'always' },
  },
});

/** 캐시를 문자열로 바꿔 기기 저장소에 씁니다. throttleTime으로 1초에 한 번만 씁니다. */
const queryPersister = createAsyncStoragePersister({
  storage: storageAdapter,
  key: 'newworld.query-cache',
  throttleTime: 1000,
});

/** 타입을 PersistQueryClientOptions로 적어 두면 Provider에 단언 없이 그대로 넘길 수 있고, 아래 query 매개변수 타입도 추론됩니다. */
export const persistOptions: Omit<PersistQueryClientOptions, 'queryClient'> = {
  persister: queryPersister,
  maxAge: 7 * DAY,
  dehydrateOptions: {
    // 성공한 쿼리만, 그리고 meta.persist가 false가 아닌 쿼리만 기기에 남깁니다(프로필·검색은 남기지 않음).
    shouldDehydrateQuery: (query) =>
      query.state.status === 'success' && query.meta?.persist !== false,
  },
};

/** 앱이 앞으로 나오거나 네트워크가 돌아오면 서버와 다시 동기화합니다. 해제 함수를 돌려줍니다. */
export const connectQueryManagers = () => {
  // 웹은 인터넷 확인으로 사이트 맨 위(/)를 요청하는데, Pages의 /NewWorld 밖이라 404가 납니다.
  // 앱은 연결 여부(isConnected, 웹은 브라우저의 온라인 상태)만 쓰므로 웹에서는 확인 요청을 끕니다.
  if (Platform.OS === 'web') NetInfo.configure({ reachabilityShouldRun: () => false });
  // 연결 상태를 TanStack Query와 오프라인 대기열(sync) 둘 다에 알립니다.
  onlineManager.setEventListener((setOnline) =>
    NetInfo.addEventListener((state) => {
      const online = state.isConnected !== false;
      setOnline(online);
      sync.setOnline(online);
    }),
  );
  const onAppState = (status: AppStateStatus) => {
    focusManager.setFocused(status === 'active');
    if (status === 'active') void sync.flush({ force: true });
  };
  const subscription = AppState.addEventListener('change', onAppState);
  // 일시적인 서버 오류나 잘못된 연결 상태 보고로 멈춘 전송을 1분마다 다시 시도합니다.
  const timer = setInterval(() => void sync.flush({ force: true }), RETRY_INTERVAL);
  // 밀린 변경을 올린 뒤에는 서버 데이터 목록만 다시 받습니다(프로필·장소 검색은 동기화와 무관).
  const unsubscribeSynced = sync.onSynced(() => {
    for (const root of Object.values(QUERY_ROOTS)) {
      void queryClient.invalidateQueries({ queryKey: [root] });
    }
  });
  return () => {
    subscription.remove();
    clearInterval(timer);
    unsubscribeSynced();
  };
};
