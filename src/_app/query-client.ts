// TanStack Query 설정과, 앱 상태·네트워크를 쿼리·동기화에 잇는 곳입니다.

import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import NetInfo from '@react-native-community/netinfo';
import { focusManager, onlineManager, QueryClient } from '@tanstack/react-query';
import type { PersistQueryClientOptions } from '@tanstack/react-query-persist-client';
import { AppState, Platform, type AppStateStatus } from 'react-native';
import { QUERY_ROOTS, sync } from '@/shared/api';
import { storageAdapter } from '@/shared/lib';

// 하루를 밀리초로 나타낸 값입니다.
const DAY = 24 * 60 * 60 * 1000;
// 멈춘 전송을 다시 시도하는 간격(1분)입니다.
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
  // 기기 저장소(AsyncStorage 모양으로 맞춘 어댑터)에 캐시를 씁니다.
  storage: storageAdapter,
  key: 'newworld.query-cache',
  throttleTime: 1000,
});

/** 타입을 PersistQueryClientOptions로 적어 두면 Provider에 단언 없이 그대로 넘길 수 있고, 아래 query 매개변수 타입도 추론됩니다. */
export const persistOptions: Omit<PersistQueryClientOptions, 'queryClient'> = {
  persister: queryPersister,
  // 저장한 지 7일이 지난 캐시는 버립니다(gcTime과 같게 맞춤).
  maxAge: 7 * DAY,
  dehydrateOptions: {
    // 성공한 쿼리만, 그리고 meta.persist가 false가 아닌 쿼리만 기기에 남깁니다(프로필·검색은 남기지 않음).
    shouldDehydrateQuery: (query) =>
      query.state.status === 'success' && query.meta?.persist !== false,
  },
};

/**
 * 서버 데이터 목록(장소·기록·인증 등)을 다시 받게 합니다. 프로필·장소 검색은 동기화와 무관해 빼 둡니다.
 * 기기에 남겨 둔 캐시를 되살린 직후에도 부릅니다: 캐시는 1초에 한 번만 기기에 쓰므로, 저장 직후 화면을 새로 열면
 * 되살린 캐시가 저장 전 값일 수 있고, 30초(staleTime) 동안은 새로 받지 않아 방금 저장한 것이 안 보였습니다.
 * 조회 함수(offline-backend)는 끊겨 있어도 기기의 마지막 값과 대기 중인 변경을 돌려주므로 오프라인에서도 안전합니다.
 */
export const refetchServerData = () => {
  for (const root of Object.values(QUERY_ROOTS)) {
    void queryClient.invalidateQueries({ queryKey: [root] });
  }
};

/** 앱이 앞으로 나오거나 네트워크가 돌아오면 서버와 다시 동기화합니다. 해제 함수를 돌려줍니다. */
export const connectQueryManagers = () => {
  // 웹은 인터넷 확인으로 사이트 맨 위(/)를 요청하는데, Pages의 /NewWorld 밖이라 404가 납니다.
  // 앱은 연결 여부(isConnected, 웹은 브라우저의 온라인 상태)만 쓰므로 웹에서는 확인 요청을 끕니다.
  if (Platform.OS === 'web') NetInfo.configure({ reachabilityShouldRun: () => false });
  // 연결 상태를 TanStack Query와 오프라인 대기열(sync) 둘 다에 알립니다.
  onlineManager.setEventListener((setOnline) =>
    NetInfo.addEventListener((state) => {
      // isConnected가 null(아직 모름)이면 연결된 것으로 봅니다.
      const online = state.isConnected !== false;
      setOnline(online);
      sync.setOnline(online);
    }),
  );
  // 앱이 앞으로 나오면(active) 쿼리에 화면 초점을 알리고, 밀린 변경도 바로 올립니다.
  const onAppState = (status: AppStateStatus) => {
    focusManager.setFocused(status === 'active');
    if (status === 'active') void sync.flush({ force: true });
  };
  // 앱이 앞·뒤로 바뀔 때마다 부릅니다. 돌려받는 subscription은 정리할 때 remove()로 풉니다.
  const subscription = AppState.addEventListener('change', onAppState);
  // 일시적인 서버 오류나 잘못된 연결 상태 보고로 멈춘 전송을 1분마다 다시 시도합니다.
  const timer = setInterval(() => void sync.flush({ force: true }), RETRY_INTERVAL);
  // 밀린 변경을 올린 뒤에는 서버 데이터 목록만 다시 받습니다.
  const unsubscribeSynced = sync.onSynced(refetchServerData);
  // effect의 정리 함수로 쓰이므로 위에서 연결한 것을 모두 풉니다.
  return () => {
    subscription.remove();
    clearInterval(timer);
    unsubscribeSynced();
  };
};
