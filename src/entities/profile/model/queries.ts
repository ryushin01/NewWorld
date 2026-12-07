// 내 프로필(닉네임, 본명, 사진)을 읽고 고치는 쿼리 훅입니다.

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { backend, type ProfileInput } from '@/shared/api';

/** 계정이 바뀌어도 이전 사람의 프로필이 보이지 않도록 회원 id를 키에 넣습니다. */
export const profileKeys = { me: (userId: string) => ['profile', userId] as const };

// 저장된 세션에서 현재 회원 id를 읽습니다. 로그인하지 않았으면 빈 글자입니다.
const currentUserId = () => backend.auth.getCachedSession()?.userId ?? '';

export const useProfile = () => {
  const userId = currentUserId();
  return useQuery({
    queryKey: profileKeys.me(userId),
    queryFn: () => backend.profile.get(),
    // 로그인하지 않았으면 쿼리를 보내지 않습니다.
    enabled: userId !== '',
    // 본명과 1시간짜리 사진 주소가 들어 있어 기기 캐시에 남기지 않습니다(query-client.ts가 이 표시를 봄).
    meta: { persist: false },
  });
};

export const useUpdateProfile = () => {
  const client = useQueryClient();
  return useMutation({
    // 저장을 시작한 회원을 기억해, 그사이 다른 계정으로 바뀌었으면 캐시에 쓰지 않습니다.
    mutationFn: async (input: ProfileInput) => {
      const userId = currentUserId();
      return { userId, profile: await backend.profile.update(input) };
    },
    // 응답으로 받은 새 프로필을 캐시에 바로 넣어, 다시 받지 않고도 화면이 바뀝니다.
    onSuccess: ({ userId, profile }) => {
      if (userId && userId === currentUserId()) {
        client.setQueryData(profileKeys.me(userId), profile);
      }
    },
  });
};
