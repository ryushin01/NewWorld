import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useBackend } from '@admin/shared/api';
import { sessionKey } from '@admin/entities/session';

/** 로그인에 성공하면 받은 세션을 캐시에 바로 넣어, 다시 묻지 않고 화면이 바뀝니다. */
export function useSignIn() {
  const backend = useBackend();
  const client = useQueryClient();
  return useMutation({
    // credentials가 없으면 데모 입장입니다(백엔드가 시드 관리자로 로그인).
    mutationFn: (credentials?: { username: string; password: string }) =>
      backend.signIn(credentials),
    // setQueryData: 서버에 다시 묻지 않고 캐시 값을 직접 바꿉니다.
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
      // 이전 관리자가 본 데이터를 모두 지웁니다.
      client.clear();
      // 세션을 null로 두면 앱이 로그인 화면으로 바뀝니다.
      client.setQueryData(sessionKey, null);
    },
  });
}
