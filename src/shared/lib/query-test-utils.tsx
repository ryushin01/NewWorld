// 테스트 전용 도우미입니다. 앱 번들에는 들어가지 않습니다(테스트 파일만 가져옴).

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

/** 테스트용 QueryClient와 감싸는 컴포넌트를 만듭니다. */
export const createQueryWrapper = () => {
  const client = new QueryClient({
    defaultOptions: {
      // gcTime이 Infinity면 캐시 정리 타이머를 두지 않아 테스트가 끝난 뒤 작업자가 바로 끝납니다.
      // 재시도를 꺼 실패를 바로 확인합니다.
      queries: { gcTime: Infinity, retry: false },
      mutations: { gcTime: Infinity },
    },
  });
  // renderHook·render의 wrapper 옵션에 넘기면 화면이 이 Provider 안에서 그려집니다.
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { client, wrapper };
};
