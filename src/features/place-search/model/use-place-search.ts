import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { backend } from '@/shared/api';

const DEBOUNCE_MS = 300;

/** 바깥 장소 검색(Edge Function place-search). 글자를 칠 때마다 보내지 않고 300ms 멈췄을 때 보냅니다(디바운스). */
export const usePlaceSearch = (query: string) => {
  const [debounced, setDebounced] = useState(query);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query.trim()), DEBOUNCE_MS);
    // 다음 글자를 치면 정리 함수가 이전 타이머를 지워, 마지막 입력에서 300ms 뒤에만 바뀝니다.
    return () => clearTimeout(timer);
  }, [query]);
  const result = useQuery({
    queryKey: ['place-search', debounced],
    queryFn: () => backend.search.places(debounced),
    enabled: debounced.length > 0,
    // 같은 검색어는 5분 동안 다시 보내지 않습니다.
    staleTime: 5 * 60 * 1000,
    gcTime: 5 * 60 * 1000,
    // 검색 결과는 기기 캐시에 남기지 않습니다.
    meta: { persist: false },
  });
  // 입력을 멈추기 전(디바운스)의 결과는 지난 검색어 것이므로, 화면이 비교할 수 있게 검색한 말을 함께 돌려줍니다.
  return { ...result, term: debounced };
};
