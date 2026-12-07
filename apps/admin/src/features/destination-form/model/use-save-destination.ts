import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useBackend, type DestinationInput } from '@admin/shared/api';
import { destinationKeys } from '@admin/entities/destination';

/** 여행지 저장. 성공하면 여행지 목록 캐시를 낡은 것으로 표시해 다시 받습니다. */
export function useSaveDestination(mode: 'create' | 'update') {
  const backend = useBackend();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: DestinationInput) => backend.saveDestination(input, mode),
    onSuccess: () => client.invalidateQueries({ queryKey: destinationKeys.all }),
  });
}
