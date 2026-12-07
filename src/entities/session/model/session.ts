// 로그인 세션 상태(Zustand 저장소)와, 앱을 켤 때 세션을 읽는 훅입니다.

import { useEffect } from 'react';
import { create } from 'zustand';
import { backend, type Session } from '@/shared/api';

type SessionState = {
  session: Session | null;
  ready: boolean;
  set: (session: Session | null) => void;
};

/** Zustand의 create는 컴포넌트 밖에 사는 작은 상태 저장소를 만듭니다. 화면은 필요한 값만 골라 구독합니다. */
export const useSessionStore = create<SessionState>((set) => ({
  session: null,
  ready: false,
  // 처음 세션을 정하면(있든 없든) ready가 true가 되어 스플래시를 내릴 수 있습니다.
  set: (session) => set({ session, ready: true }),
}));

/** 앱 시작 시 저장된 세션을 읽고 이후 변경(로그인·로그아웃·토큰 갱신)을 구독합니다. */
export const useSessionBootstrap = () => {
  const setSession = useSessionStore((state) => state.set);
  useEffect(() => {
    // 토큰 갱신이 끝나기를 기다리면 오프라인에서 시작 화면에 오래 묶입니다. 기기에 남은 세션으로 먼저 엽니다.
    const cached = backend.auth.getCachedSession();
    if (cached) setSession(cached);
    // 서버에서 확인한 세션으로 바꿉니다. 실패하면 기기 세션이 없을 때만 로그아웃 상태로 둡니다.
    backend.auth.getSession().then(setSession, () => {
      if (!cached) setSession(null);
    });
    // subscribe가 돌려주는 구독 해제 함수를 그대로 effect의 정리 함수로 씁니다.
    return backend.auth.subscribe(setSession);
  }, [setSession]);
};
