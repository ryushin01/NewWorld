import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useBackend } from '@admin/shared/api';
import { sessionKey } from '@admin/entities/session';

/** 로그인에 성공하면 받은 세션을 캐시에 바로 넣어, 다시 묻지 않고 화면이 바뀝니다. */
export function useSignIn() {
  const backend = useBackend();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (credentials?: { username: string; password: string }) =>
      backend.signIn(credentials),
    onSuccess: (session) => client.setQueryData(sessionKey, session),
  });
}

/** 로그아웃하면 캐시를 모두 비워 다음 관리자에게 이전 데이터가 보이지 않게 합니다. */
export function useSignOut() {
  const backend = useBackend();
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => backend.signOut(),
    onSuccess: () => {
      client.clear();
      client.setQueryData(sessionKey, null);
    },
  });
}
