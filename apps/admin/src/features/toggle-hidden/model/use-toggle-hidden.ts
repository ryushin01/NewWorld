import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useBackend } from '@admin/shared/api';
import { badgeKeys } from '@admin/entities/badge';
import { courseKeys } from '@admin/entities/course';
import { destinationKeys } from '@admin/entities/destination';

export type HideableKind = 'destination' | 'course' | 'badge';

/**
 * 숨기면 앱에서 보이지 않고 어드민에서만 보입니다. 지우지 않아 언제든 되돌립니다.
 * 종류에 따라 부를 백엔드 함수와 다시 받을 목록이 달라집니다.
 */
export function useToggleHidden(kind: HideableKind) {
  const backend = useBackend();
  const client = useQueryClient();
  return useMutation({
    // 종류에 맞는 백엔드 함수를 불러 숨김 값을 바꿉니다.
    mutationFn: ({ id, hidden }: { id: string; hidden: boolean }) =>
      kind === 'destination'
        ? backend.setDestinationHidden(id, hidden)
        : kind === 'course'
          ? backend.setCourseHidden(id, hidden)
          : backend.setBadgeHidden(id, hidden),
    // 같은 종류의 목록 캐시를 낡은 것으로 표시해 숨김 표시가 바로 반영되게 합니다.
    onSuccess: () =>
      client.invalidateQueries({
        queryKey:
          kind === 'destination'
            ? destinationKeys.all
            : kind === 'course'
              ? courseKeys.all
              : badgeKeys.all,
      }),
  });
}
