import { createContext, useContext, type ReactNode } from 'react';
import type { AdminBackend } from './types';

/** 화면이 백엔드를 props로 계속 넘기지 않고 꺼내 쓰게 하는 Context. 테스트는 가짜 백엔드를 넣습니다. */
const BackendContext = createContext<AdminBackend | null>(null);

export function BackendProvider({
  backend,
  children,
}: {
  backend: AdminBackend;
  children: ReactNode;
}) {
  return <BackendContext value={backend}>{children}</BackendContext>;
}

/** Provider 밖에서 쓰면 바로 알 수 있게 오류를 던집니다. */
export function useBackend() {
  const backend = useContext(BackendContext);
  // 기본값 null 그대로면 Provider 밖에서 부른 것입니다.
  if (!backend) throw new Error('BackendProvider 안에서만 쓸 수 있습니다.');
  return backend;
}
