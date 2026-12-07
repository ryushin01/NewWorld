// 앱의 뿌리 레이아웃. 세션·글꼴을 준비하고, 로그인 여부로 들어갈 수 있는 화면을 나눕니다.

// 오류 모니터링은 다른 모듈보다 먼저 시작해 앱을 여는 중의 오류도 잡습니다(import는 적힌 순서대로 실행됨).
import { withMonitoring } from './monitoring';
import { useQueryClient } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef } from 'react';
import { useSessionBootstrap, useSessionStore } from '@/entities/session';
// 백그라운드 도착 작업은 앱이 깨어날 때 가장 먼저 정의되어야 하므로 루트에서 불러옵니다.
import { useNotificationLink, useStopArrivalOnSignOut } from '@/features/arrival-alert';
import { RecoveryCodeModal } from '@/features/auth';
import { installWebAlert } from '@/shared/lib';
import { useAppFonts, useColors } from '@/shared/ui';
import { Providers } from './providers';

// 준비가 끝날 때까지 스플래시를 내리지 않습니다.
SplashScreen.preventAutoHideAsync();
installWebAlert();

/** 다른 계정의 데이터가 남지 않도록 로그아웃하거나 계정이 바뀌면 쿼리 캐시를 비웁니다. */
const useClearCacheOnSignOut = () => {
  const client = useQueryClient();
  const userId = useSessionStore((state) => state.session?.userId);
  // 이전 렌더의 회원 id를 기억합니다(ref는 바뀌어도 다시 그리지 않음).
  const previous = useRef(userId);
  useEffect(() => {
    // 회원 id가 있다가 없어지거나 다른 id로 바뀐 때만 비웁니다(처음 로그인은 제외).
    if (previous.current && previous.current !== userId) client.clear();
    previous.current = userId;
  }, [client, userId]);
};

const Navigator = () => {
  const colors = useColors();
  // 앱을 열 때 기기에 저장된 세션을 읽어 옵니다.
  useSessionBootstrap();
  useClearCacheOnSignOut();
  const session = useSessionStore((state) => state.session);
  const sessionReady = useSessionStore((state) => state.ready);
  const fontsReady = useAppFonts();
  const ready = sessionReady && fontsReady;
  // 알림을 눌러 앱이 열리면 해당 화면으로 이동합니다(준비되고 로그인한 뒤에만).
  useNotificationLink(ready && !!session);
  // 로그아웃하면 도착 알림 감시를 멈춥니다.
  useStopArrivalOnSignOut(session?.userId ?? null, sessionReady);

  useEffect(() => {
    // 준비가 끝나면 스플래시를 내립니다.
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  // 세션과 글꼴이 준비되기 전에는 아무것도 그리지 않아 스플래시 화면이 그대로 보입니다.
  if (!ready) return null;

  return (
    <>
      {/* 상태 표시줄 글자 색을 라이트·다크 테마에 맞춥니다. */}
      <StatusBar style="auto" />
      <Stack
        // 헤더는 각 화면이 직접 그리고, 화면 전환 중 비치는 바탕을 테마색으로 맞춥니다.
        screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.surface } }}
      >
        {/* Stack.Protected: guard가 false면 이 안의 화면에 들어갈 수 없고 redirectTo로 보냅니다. */}
        {/* 이름순 첫 화면이 아니라 로그인 화면으로 보내도록 돌아갈 곳을 정해 둡니다. */}
        <Stack.Protected guard={!!session} redirectTo="/sign-in">
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="destination/[id]" />
          <Stack.Screen name="courses" />
          <Stack.Screen name="timeline" />
          <Stack.Screen name="passport" />
          <Stack.Screen name="trips" />
          <Stack.Screen name="trip/new" />
          <Stack.Screen name="trip/[id]/index" />
          <Stack.Screen name="trip/[id]/edit" />
          {/* 검색은 옆으로 밀려 들어오지 않고 서서히 나타납니다. */}
          <Stack.Screen name="search" options={{ animation: 'fade' }} />
          <Stack.Screen name="map-pick" />
          <Stack.Screen name="place/new" />
          <Stack.Screen name="place/[id]/index" />
          <Stack.Screen name="place/[id]/edit" />
          <Stack.Screen name="places" />
          <Stack.Screen name="record/new" />
          <Stack.Screen name="record/[id]/index" />
          <Stack.Screen name="record/[id]/edit" />
          <Stack.Screen name="checklist" />
          <Stack.Screen name="stats" />
          <Stack.Screen name="sync" />
          <Stack.Screen name="profile-edit" />
          <Stack.Screen name="password" />
          <Stack.Screen name="recovery-code" />
        </Stack.Protected>
        {/* 로그인한 사람은 로그인·가입 화면에 들어가지 않고 첫 화면으로 갑니다. */}
        <Stack.Protected guard={!session} redirectTo="/">
          <Stack.Screen name="sign-in" />
          <Stack.Screen name="sign-up" />
          <Stack.Screen name="recover" />
        </Stack.Protected>
      </Stack>
      {/* 가입·복구·다시 발급 직후 한 번만 복구 코드를 보여 줍니다. */}
      <RecoveryCodeModal />
    </>
  );
};

const RootLayoutBase = () => (
  <Providers>
    <Navigator />
  </Providers>
);

export const RootLayout = withMonitoring(RootLayoutBase);
