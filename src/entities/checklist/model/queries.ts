// 체크리스트를 읽고 바꾸는 쿼리 훅입니다. 체크는 서버 응답을 기다리지 않고 화면부터 바꿉니다(낙관적 업데이트).

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { backend, QUERY_ROOTS, type ChecklistItem } from '@/shared/api';

const checklistKey = [QUERY_ROOTS.checklist] as const;

export const useChecklist = () =>
  useQuery({ queryKey: checklistKey, queryFn: () => backend.checklist.list() });

/**
 * 낙관적 업데이트를 하는 mutation을 만드는 공용 도우미입니다. React 19의 useOptimistic은 컴포넌트 안에서만
 * 잠깐 보이는 값이라, 여러 화면이 함께 보고 기기에도 남는 쿼리 캐시는 TanStack Query의 onMutate로 바꿉니다.
 * mutationFn: 서버에 보낼 작업, apply: 지금 목록에 입력을 적용한 새 목록을 만드는 함수.
 */
const useOptimisticChecklist = <T>(
  mutationFn: (input: T) => Promise<void>,
  apply: (current: ChecklistItem[], input: T) => ChecklistItem[],
) => {
  const client = useQueryClient();
  return useMutation({
    mutationFn,
    // 신호가 약한 유적지에서도 바로 체크되도록 응답을 기다리지 않고 캐시부터 바꿉니다.
    onMutate: async (input: T) => {
      // 받는 중인 목록이 있으면 취소합니다. 늦게 도착한 옛 목록이 방금 바꾼 화면을 덮어쓰지 않게 합니다.
      await client.cancelQueries({ queryKey: checklistKey });
      // 실패하면 되돌리려고 바꾸기 전 목록을 기억합니다.
      const previous = client.getQueryData<ChecklistItem[]>(checklistKey);
      client.setQueryData<ChecklistItem[]>(checklistKey, apply(previous ?? [], input));
      // 여기서 돌려준 값은 onError의 context로 전달됩니다.
      return { previous };
    },
    // 서버가 거절하면 기억해 둔 목록으로 되돌립니다.
    onError: (_error, _input, context) => {
      if (context?.previous) client.setQueryData(checklistKey, context.previous);
    },
    // 성공·실패와 상관없이 마지막에 서버의 진짜 목록을 다시 받아 맞춥니다.
    onSettled: () => client.invalidateQueries({ queryKey: checklistKey }),
  });
};

export const useUpsertChecklist = () =>
  useOptimisticChecklist(
    (items: ChecklistItem[]) => backend.checklist.upsert(items),
    (current, items) => {
      // 바꾼 항목은 빼고 새 값을 넣은 뒤 순서대로 정렬합니다(새 항목은 추가, 있던 항목은 교체).
      const ids = new Set(items.map((item) => item.id));
      return [...current.filter((item) => !ids.has(item.id)), ...items].sort(
        (a, b) => a.position - b.position,
      );
    },
  );

export const useRemoveChecklist = () =>
  useOptimisticChecklist(
    (ids: string[]) => backend.checklist.remove(ids),
    (current, ids) => current.filter((item) => !ids.includes(item.id)),
  );
