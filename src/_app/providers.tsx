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
import {
  connectQueryManagers,
  persistOptions,
  queryClient,
  refetchServerData,
} from './query-client';

export const Providers = ({ children }: { children: ReactNode }) => {
  // 기기의 라이트·다크 설정을 따릅니다.
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  // connectQueryManagers는 정리 함수를 돌려주므로 effect에 그대로 넘길 수 있습니다(처음 한 번 연결, 떠날 때 해제).
  useEffect(connectQueryManagers, []);
  return (
    // 제스처(시트 끌기·사진 확대)가 동작하려면 앱 전체를 이것으로 감싸야 하고, flex 1로 화면을 채웁니다.
    <GestureHandlerRootView style={{ flex: 1 }}>
      {/* 키보드가 올라올 때 화면을 맞추는 react-native-keyboard-controller의 기준입니다. */}
      <KeyboardProvider>
        <TamaguiProvider config={tamaguiConfig} defaultTheme={scheme}>
          {/* 쿼리 캐시를 기기에 저장했다가 다음 실행 때 먼저 보여 줍니다(오프라인에서도 마지막 화면이 뜸). */}
          {/* onSuccess: 되살린 캐시는 먼저 보여 주기만 하고, 곧바로 기기의 최신 값(대기 중인 변경 포함)으로 다시 받습니다. */}
          <PersistQueryClientProvider
            client={queryClient}
            persistOptions={persistOptions}
            onSuccess={refetchServerData}
          >
            {children}
            {/* 토스트 알림은 모든 화면 위에 보이도록 한 번만 둡니다. */}
            <Toaster position="top-center" theme={scheme} />
          </PersistQueryClientProvider>
        </TamaguiProvider>
      </KeyboardProvider>
    </GestureHandlerRootView>
  );
};
