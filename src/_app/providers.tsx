// 앱 전체를 감싸는 Provider들입니다. 바깥부터 제스처 → 키보드 → 테마 → 쿼리 캐시(기기에 저장) 순서입니다.

import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import type { ReactNode } from 'react';
import { useEffect } from 'react';
import { useColorScheme } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { Toaster } from 'sonner-native';
import { TamaguiProvider } from 'tamagui';
import { tamaguiConfig } from '../../tamagui.config';
import { connectQueryManagers, persistOptions, queryClient } from './query-client';

export const Providers = ({ children }: { children: ReactNode }) => {
  // 기기의 라이트·다크 설정을 따릅니다.
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  // connectQueryManagers는 정리 함수를 돌려주므로 effect에 그대로 넘길 수 있습니다(처음 한 번 연결, 떠날 때 해제).
  useEffect(connectQueryManagers, []);
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <KeyboardProvider>
        <TamaguiProvider config={tamaguiConfig} defaultTheme={scheme}>
          {/* 쿼리 캐시를 기기에 저장했다가 다음 실행 때 먼저 보여 줍니다(오프라인에서도 마지막 화면이 뜸). */}
          <PersistQueryClientProvider client={queryClient} persistOptions={persistOptions}>
            {children}
            <Toaster position="top-center" theme={scheme} />
          </PersistQueryClientProvider>
        </TamaguiProvider>
      </KeyboardProvider>
    </GestureHandlerRootView>
  );
};
