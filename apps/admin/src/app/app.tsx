import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Suspense, useEffect, useRef, useState } from 'react';
import { BackendProvider, type AdminBackend } from '@admin/shared/api';
import { matchPath, navigate, ParamsProvider, usePath } from '@admin/shared/lib';
import { AnnouncerProvider, ErrorState, Loading, PageLoading } from '@admin/shared/ui';
import { useSession } from '@admin/entities/session';
import { LoginPage } from '@admin/pages/login';
import { NotFoundPage } from '@admin/pages/not-found';
import { LoadingScreen } from '@admin/widgets/loading-screen';
import { Shell } from '@admin/widgets/shell';
import { ROUTES } from './routes';

/** 지금 주소와 로그인 상태에 맞는 화면을 고릅니다. 로그인 전에는 어떤 주소든 로그인 화면입니다. */
function Router() {
  const path = usePath();
  const session = useSession();
  // 직전 주소·로그인 상태. 무엇이 바뀌었는지 비교하려고 다시 그려도 값이 남는 ref에 둡니다.
  const previous = useRef<{ path: string; signedIn: boolean | undefined } | null>(null);
  // undefined는 아직 확인 중이라는 뜻입니다.
  const signedIn = session.data === undefined ? undefined : Boolean(session.data);

  // 화면이 바뀌거나 막 로그인했으면 새 화면의 제목(h1)으로 초점을 옮겨 스크린 리더가 바뀐 화면을 알 수 있게 합니다.
  // 처음 열거나 새로고침했을 때는 옮기지 않아 Tab이 본문 바로가기부터 시작합니다.
  useEffect(() => {
    const before = previous.current;
    previous.current = { path, signedIn };
    // 로그인 확인 전이거나 첫 그리기이면 비교할 이전 값이 없어 건너뜁니다.
    if (signedIn === undefined || !before || before.signedIn === undefined) return;
    // 주소도 로그인 상태도 그대로면 초점을 옮기지 않습니다.
    if (before.path === path && before.signedIn === signedIn) return;
    // 새 화면은 맨 위부터 보여 줍니다.
    window.scrollTo(0, 0);
    // 화면 코드를 받는 동안은 제목이 아직 없으므로, 나타날 때까지 매 프레임 다시 찾습니다(180번, 약 3초).
    let frame = 0;
    let tries = 0;
    const focusTitle = () => {
      // 코드를 받는 동안 Suspense가 이전 화면을 숨긴 채 남겨 두므로, 화면에 보이는 제목만 고릅니다.
      const title = [...document.querySelectorAll<HTMLElement>('[data-page-title]')].find(
        (element) => element.getClientRects().length > 0,
      );
      // preventScroll: 초점을 주면서 화면이 제목 쪽으로 따로 스크롤되지 않게 합니다.
      if (title) title.focus({ preventScroll: true });
      else if (++tries < 180) frame = requestAnimationFrame(focusTitle);
    };
    frame = requestAnimationFrame(focusTitle);
    // 화면이 또 바뀌거나 사라지면 예약한 탐색을 멈춥니다.
    return () => cancelAnimationFrame(frame);
  }, [path, signedIn]);

  // 로그인한 채 첫 주소나 로그인 주소로 오면 대시보드로 보냅니다.
  useEffect(() => {
    // replace: 뒤로 가기 기록에 남기지 않아, 뒤로 가도 다시 튕겨 오지 않습니다.
    if (session.data && (path === '/' || path === '/login'))
      navigate('/dashboard', { replace: true });
  }, [path, session.data]);

  // 로그인 여부를 확인하는 동안에는 로그인 화면이 잠깐 비치지 않도록 로딩만 보여 줍니다.
  if (session.isPending) return <Loading label="관리자 정보를 확인하는 중입니다" />;
  // 확인에 실패해도 다시 로그인할 수 있게 오류와 로그인 화면을 함께 보여 줍니다.
  if (session.error) {
    return (
      <>
        <ErrorState error={session.error} />
        <LoginPage />
      </>
    );
  }
  if (!session.data) return <LoginPage />;

  // 경로 표를 위에서부터 맞춰 보고 처음 맞는 화면을 그립니다. 주소의 :id 값은 ParamsProvider로 넘깁니다.
  for (const route of ROUTES) {
    // 주소가 맞으면 :id 같은 값이 담긴 객체를, 아니면 null을 돌려줍니다.
    const params = matchPath(route.pattern, path);
    if (params) {
      return (
        <Shell session={session.data}>
          <ParamsProvider params={params}>
            {/* 화면 코드(lazy)를 받는 동안 PageLoading을 보여 줍니다. */}
            <Suspense fallback={<PageLoading />}>
              <route.Page />
            </Suspense>
          </ParamsProvider>
        </Shell>
      );
    }
  }
  return (
    <Shell session={session.data}>
      {/* 첫 주소는 곧 대시보드로 옮겨 가므로 로딩을, 그 밖의 주소는 없는 화면을 보여 줍니다. */}
      {path === '/' || path === '/login' ? <Loading /> : <NotFoundPage />}
    </Shell>
  );
}

/** 서버 데이터 캐시. 실패하면 한 번만 다시 시도하고, 받은 지 30초 안에는 다시 받지 않습니다. */
export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      // refetchOnWindowFocus: 창으로 돌아올 때 자동으로 다시 받지 않습니다.
      queries: { retry: 1, refetchOnWindowFocus: false, staleTime: 30_000 },
    },
  });
}

/** 백엔드(데모·Supabase)를 받아 쿼리·알림·라우터를 묶습니다. 테스트는 백엔드와 쿼리 클라이언트를 직접 넘깁니다. */
export function App({
  backend,
  queryClient,
}: {
  backend: AdminBackend;
  queryClient?: QueryClient;
}) {
  // useState의 초기화 함수로 만들어, 다시 그려도 같은 클라이언트를 씁니다.
  const [client] = useState(() => queryClient ?? createQueryClient());
  return (
    <QueryClientProvider client={client}>
      <BackendProvider backend={backend}>
        <AnnouncerProvider>
          {/* 처음 열 때 한 번 덮는 시작 화면입니다. 라우터와 별개로 그려집니다. */}
          <LoadingScreen />
          <Router />
        </AnnouncerProvider>
      </BackendProvider>
    </QueryClientProvider>
  );
}
