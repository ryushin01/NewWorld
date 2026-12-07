// 여행 계획을 읽고 저장·삭제하는 쿼리 훅입니다.

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { backend, QUERY_ROOTS, type Trip } from '@/shared/api';

const tripKeys = { all: [QUERY_ROOTS.trips] as const };

export const useTrips = () =>
  useQuery({ queryKey: tripKeys.all, queryFn: () => backend.trips.list() });

/**
 * 여행 하나. 목록 캐시를 함께 쓰고 select로 그 여행만 꺼냅니다.
 * 쿼리 결과를 `{ ...query }`로 펼치면 TanStack Query가 "화면이 실제로 읽은 속성만 지켜보는" 최적화를 못 해
 * 아무 값이 바뀌어도 다시 그리게 되므로, 펼치지 않고 select를 씁니다.
 */
export const useTrip = (id: string) =>
  useQuery({
    queryKey: tripKeys.all,
    queryFn: () => backend.trips.list(),
    select: (trips) => trips.find((trip) => trip.id === id),
  });

export const useSaveTrip = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (trip: Trip) => backend.trips.save(trip),
    // 저장하면 여행 목록을 다시 받습니다.
    onSuccess: () => client.invalidateQueries({ queryKey: tripKeys.all }),
  });
};

export const useDeleteTrip = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => backend.trips.remove(id),
    // 지우면 여행 목록을 다시 받습니다.
    onSuccess: () => client.invalidateQueries({ queryKey: tripKeys.all }),
  });
};
