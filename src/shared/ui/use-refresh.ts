// 당겨서 새로 고침과 같은 일을 하는 '새로 고침' 버튼이 함께 쓰는 훅입니다.
// 토스트(sonner-native)를 쓰므로 순수 함수만 두는 shared/lib가 아니라 여기에 둡니다.
// 화면이 보여 주는 조회들을 한꺼번에 다시 불러오고, 진행·결과를 화면 낭독기에 알립니다.

import { useRef, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { toast } from 'sonner-native';
import { toErrorMessage } from '../lib/errors';

/** TanStack Query 조회 결과에서 이 훅이 쓰는 부분만 적은 모양입니다. */
type Refetchable = { refetch: () => Promise<{ isError: boolean; error: unknown }> };

export type RefreshState = {
  /** 사용자가 당기거나 버튼을 눌러 다시 불러오는 동안만 true입니다. */
  refreshing: boolean;
  refresh: () => Promise<void>;
  /** 웹의 role="status" 영역에 넣을 문구입니다. */
  status: string;
};

/** 조건에 따라 뺄 조회는 false·null·undefined로 넘기면 건너뜁니다(예: 검색어가 없을 때의 검색). */
export const useRefresh = (
  ...queries: (Refetchable | false | null | undefined)[]
): RefreshState => {
  // isRefetching을 쓰지 않는 까닭: 저장 뒤 자동으로 다시 불러올 때까지 돌림표가 내려오면 화면이 흔들립니다.
  const [refreshing, setRefreshing] = useState(false);
  const [status, setStatus] = useState('');
  // 상태는 다음 렌더에야 바뀌므로, 같은 렌더 안의 두 번째 당김·누름은 ref로 막습니다.
  const busy = useRef(false);

  const say = (message: string) => {
    setStatus(message);
    // iOS·Android 화면 낭독기에 알립니다. 웹에서는 아무 일도 하지 않아 status 영역이 대신 읽습니다.
    AccessibilityInfo.announceForAccessibility(message);
  };

  const refresh = async () => {
    if (busy.current) return;
    busy.current = true;
    setRefreshing(true);
    say('새로 고치는 중입니다.');
    try {
      // refetch는 실패해도 던지지 않고 결과에 isError를 담아 돌려줍니다.
      const results = await Promise.all(
        queries.flatMap((query) => (query ? [query.refetch()] : [])),
      );
      const failed = results.find((result) => result.isError);
      if (failed) {
        const message = toErrorMessage(failed.error, '새로 고치지 못했습니다.');
        // 캐시에 남은 화면은 그대로 두고, 다른 오류와 같은 토스트로 알립니다.
        toast.error(message);
        say(message);
      } else {
        say('새로 고쳤습니다.');
      }
    } finally {
      busy.current = false;
      setRefreshing(false);
    }
  };

  return { refreshing, refresh, status };
};
