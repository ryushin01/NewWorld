import { useQuery } from '@tanstack/react-query';
import { useBackend } from '@admin/shared/api';

/** 쿼리 키. 저장한 뒤 invalidateQueries에 같은 키를 넘겨 목록을 다시 받습니다. */
export const badgeKeys = { all: ['badges'] as const };

export function useBadges() {
  const backend = useBackend();
  return useQuery({ queryKey: badgeKeys.all, queryFn: () => backend.listBadges() });
}
