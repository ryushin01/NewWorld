import type { ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { useColorScheme } from 'react-native';
import { TamaguiProvider, View } from 'tamagui';
import { MessageView } from '@/shared/ui';
import { tamaguiConfig } from '../../tamagui.config';
import { reportError } from './monitoring';

/**
 * 화면을 그리다 예외가 나면 Release 앱은 빈 화면으로 멈춥니다. 그 대신 안내와 다시 시도를 보여 줍니다.
 * 루트 레이아웃 전체를 대신해 그려지므로 테마를 다시 두고, 시작 중에 났다면 남은 스플래시를 내립니다.
 */
export const AppErrorBoundary = ({ error, retry }: ErrorBoundaryProps) => {
  // 기기의 다크 모드 설정을 읽어 테마를 고릅니다(다른 값은 라이트로 봅니다).
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  // 오류가 바뀔 때마다 한 번씩 모니터링으로 보내고 콘솔에 남깁니다.
  useEffect(() => {
    // 스플래시가 이미 내려간 뒤에는 실패할 수 있어 오류를 무시합니다.
    SplashScreen.hideAsync().catch(() => undefined);
    reportError(error);
    console.error(error);
  }, [error]);
  return (
    <TamaguiProvider config={tamaguiConfig} defaultTheme={scheme}>
      {/* 화면 전체를 테마 바탕색으로 채웁니다. */}
      <View flex={1} backgroundColor="surface" testID="app-error">
        <MessageView
          message="화면을 보여 주지 못했습니다. 다시 시도해도 같으면 앱을 껐다가 다시 열어 주세요."
          actionLabel="다시 시도"
          // retry는 Expo Router가 주는 "그 화면 다시 그리기" 함수입니다.
          onAction={() => void retry()}
        />
      </View>
    </TamaguiProvider>
  );
};
