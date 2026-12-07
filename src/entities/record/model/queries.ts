// 여행 기록을 읽고 저장·삭제하는 쿼리 훅입니다.

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { backend, QUERY_ROOTS, type RecordSaveInput, type TripRecord } from '@/shared/api';

// 키를 records 뿌리 아래에 두어, all로 무효화하면 목록과 상세가 함께 다시 받아집니다.
const recordKeys = {
  all: [QUERY_ROOTS.records] as const,
  list: [QUERY_ROOTS.records, 'list'] as const,
  detail: (id: string) => [QUERY_ROOTS.records, 'detail', id] as const,
};

/**
 * 기록 목록. 장소별 기록도 전체 목록 하나를 함께 쓰고 화면에서 거릅니다.
 * 오프라인 계층이 어차피 전체를 받아 거르므로, 장소마다 따로 받으면 같은 목록을 여러 번 내려받습니다.
 */
export const useRecords = (placeId?: string) => {
  // select는 캐시의 데이터를 화면에 넘기기 전에 바꾸는 함수입니다. useCallback으로 같은 함수를 유지해야
  // TanStack Query가 렌더마다 다시 거르지 않습니다.
  const select = useCallback(
    (records: TripRecord[]) => records.filter((record) => record.placeId === placeId),
    [placeId],
  );
  return useQuery({
    queryKey: recordKeys.list,
    queryFn: () => backend.records.list(),
    // 장소를 넘기지 않으면 거르지 않고 전체를 줍니다.
    select: placeId ? select : undefined,
  });
};

/** 기록 수와 최근 방문일이 장소 목록에도 들어가므로 두 목록을 함께 다시 받습니다. */
const invalidateRecordsAndPlaces = (client: ReturnType<typeof useQueryClient>) =>
  Promise.all([
    client.invalidateQueries({ queryKey: recordKeys.all }),
    client.invalidateQueries({ queryKey: [QUERY_ROOTS.places] }),
  ]);

export const useRecord = (id: string) =>
  useQuery({ queryKey: recordKeys.detail(id), queryFn: () => backend.records.get(id) });

export const useSaveRecord = (id?: string) => {
  const client = useQueryClient();
  return useMutation({
    // id가 있으면 고치고, 없으면 새로 만듭니다.
    mutationFn: (input: RecordSaveInput) =>
      id ? backend.records.update(id, input) : backend.records.create(input),
    onSuccess: () => invalidateRecordsAndPlaces(client),
  });
};

export const useDeleteRecord = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => backend.records.remove(id),
    // 지운 기록의 상세 캐시는 없애고, 목록은 다시 받습니다.
    onSuccess: (_data, id) => {
      client.removeQueries({ queryKey: recordKeys.detail(id) });
      return invalidateRecordsAndPlaces(client);
    },
  });
};
