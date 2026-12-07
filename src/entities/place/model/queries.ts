// 장소 목록·상세를 읽고 저장·삭제하는 쿼리 훅입니다.

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { backend, QUERY_ROOTS, type PlaceInput } from '@/shared/api';

export const placeKeys = {
  all: [QUERY_ROOTS.places] as const,
  // 상세 키는 목록 키 뒤에 id를 붙여, 목록 키로 무효화하면 상세도 함께 무효화됩니다(키 앞부분 일치).
  detail: (id: string) => [QUERY_ROOTS.places, id] as const,
};

/**
 * 장소 이름·분류는 기록에도 들어가고, 장소를 지우면 기록도 지워지므로 두 목록을 함께 다시 받습니다.
 * Promise.all은 두 작업을 동시에 시작하고 둘 다 끝나기를 기다립니다.
 */
const invalidatePlacesAndRecords = (client: ReturnType<typeof useQueryClient>) =>
  Promise.all([
    client.invalidateQueries({ queryKey: placeKeys.all }),
    client.invalidateQueries({ queryKey: [QUERY_ROOTS.records] }),
  ]);

export const usePlaces = () =>
  useQuery({ queryKey: placeKeys.all, queryFn: () => backend.places.list() });

/** enabled가 false면 쿼리를 보내지 않습니다(예: 새로 만드는 화면). */
export const usePlace = (id: string, options?: { enabled?: boolean }) =>
  useQuery({
    queryKey: placeKeys.detail(id),
    queryFn: () => backend.places.get(id),
    enabled: options?.enabled,
  });

/** id가 있으면 고치기, 없으면 새로 만들기입니다. */
export const useSavePlace = (id?: string) => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: PlaceInput) =>
      id ? backend.places.update(id, input) : backend.places.create(input),
    // Promise를 돌려주면 목록을 다시 받을 때까지 mutation이 진행 중으로 남습니다.
    onSuccess: () => invalidatePlacesAndRecords(client),
  });
};

export const useDeletePlace = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => backend.places.remove(id),
    // 지운 장소의 상세 캐시는 아예 없애 뒤로 가도 지운 장소가 보이지 않게 합니다.
    onSuccess: (_data, id) => {
      client.removeQueries({ queryKey: placeKeys.detail(id) });
      return invalidatePlacesAndRecords(client);
    },
  });
};
