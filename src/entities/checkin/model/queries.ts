// 현장 인증 목록을 읽고 새 인증을 저장하는 TanStack Query 훅입니다.

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { backend, QUERY_ROOTS, type CheckIn } from '@/shared/api';

/**
 * 쿼리 키는 캐시의 주소입니다. `as const`로 배열을 읽기 전용 튜플로 만들어 타입이 정확해집니다.
 * QUERY_ROOTS의 이름을 쓰면 오프라인 계층이 같은 이름으로 캐시를 찾을 수 있습니다.
 */
const checkinKeys = { all: [QUERY_ROOTS.checkins] as const };

/** useQuery는 queryFn으로 데이터를 받아 캐시에 두고, 같은 키를 쓰는 모든 화면이 그 캐시를 함께 봅니다. */
export const useCheckins = () =>
  useQuery({ queryKey: checkinKeys.all, queryFn: () => backend.checkins.list() });

export const useCreateCheckin = () => {
  const client = useQueryClient();
  // useMutation은 서버 데이터를 바꾸는 작업(저장·삭제)을 다룹니다. isPending·error 같은 상태도 함께 줍니다.
  return useMutation({
    mutationFn: (checkIn: CheckIn) => backend.checkins.create(checkIn),
    // 저장이 끝나면 목록 캐시를 "낡음"으로 표시해, 보고 있는 화면이 새 목록을 다시 받게 합니다.
    onSuccess: () => client.invalidateQueries({ queryKey: checkinKeys.all }),
  });
};
