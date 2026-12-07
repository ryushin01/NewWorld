import { useQuery } from '@tanstack/react-query';
import { useBackend } from '@admin/shared/api';

export const sessionKey = ['session'] as const;

/** 로그인한 관리자. 로그인·로그아웃 때 setQueryData로 직접 바꾸므로 저절로 다시 받지 않습니다(staleTime: Infinity). */
export function useSession() {
  const backend = useBackend();
  return useQuery({
    // 캐시를 구분하는 이름표입니다. 로그인·로그아웃에서 같은 키로 값을 바꿉니다.
    queryKey: sessionKey,
    // 백엔드에서 지금 로그인한 관리자를 가져옵니다.
    queryFn: () => backend.getSession(),
    staleTime: Infinity,
  });
}
