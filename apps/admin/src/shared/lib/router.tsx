import {
  createContext,
  use,
  useSyncExternalStore,
  type AnchorHTMLAttributes,
  type ReactNode,
} from 'react';

/**
 * 해시 주소(#/destinations) 라우터. GitHub Pages 하위 경로(/NewWorld/admin/)에서
 * 새로고침해도 404가 나지 않고, 서버 설정 없이 오프라인에서도 돕니다.
 * 라이브러리 없이 hashchange 이벤트와 useSyncExternalStore로 만듭니다.
 */
const subscribe = (callback: () => void) => {
  window.addEventListener('hashchange', callback);
  return () => window.removeEventListener('hashchange', callback);
};

let lastPath = '/';
/** '#main'(본문 바로가기)처럼 '/'로 시작하지 않는 해시는 화면 이동으로 보지 않고 직전 경로를 유지합니다. */
const readPath = () => {
  const hash = window.location.hash;
  // '#/a?x=1' → '/a'. 앞의 '#'과 뒤의 쿼리 문자열을 떼어 냅니다.
  if (hash.startsWith('#/')) lastPath = hash.slice(1).split('?')[0] ?? '/';
  // 해시가 없으면 첫 화면입니다.
  else if (!hash) lastPath = '/';
  return lastPath;
};

/** 지금 경로를 구독합니다. 세 번째 인자는 서버 렌더링용 값입니다(여기서는 쓰지 않음). */
export function usePath() {
  return useSyncExternalStore(subscribe, readPath, () => '/');
}

/** 코드에서 화면을 옮깁니다. replace면 방문 기록을 남기지 않습니다(뒤로 가기로 돌아오지 않음). */
export function navigate(to: string, options: { replace?: boolean } = {}) {
  const url = `${window.location.pathname}${window.location.search}#${to}`;
  if (options.replace) {
    window.history.replaceState(null, '', url);
    // replaceState는 hashchange를 일으키지 않으므로 직접 알립니다.
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  } else {
    // 해시를 바꾸면 방문 기록이 남고 hashchange가 저절로 일어납니다.
    window.location.hash = to;
  }
}

/** '/destinations/:id/edit' 같은 패턴과 주소를 맞춰 보고 매개변수를 돌려줍니다. 맞지 않으면 null입니다. */
export function matchPath(pattern: string, path: string): Record<string, string> | null {
  const patternParts = pattern.split('/').filter(Boolean);
  // filter(Boolean)으로 앞뒤 슬래시가 만든 빈 조각을 뺍니다.
  const pathParts = path.split('/').filter(Boolean);
  // 구간 수가 다르면 같은 주소가 아닙니다.
  if (patternParts.length !== pathParts.length) return null;
  const params: Record<string, string> = {};
  for (const [index, part] of patternParts.entries()) {
    // 같은 자리의 실제 주소 조각입니다.
    const value = pathParts[index] ?? '';
    // ':id' 자리는 매개변수로 담고(%20 같은 인코딩은 풀어서), 나머지는 글자가 같아야 합니다.
    if (part.startsWith(':')) {
      try {
        params[part.slice(1)] = decodeURIComponent(value);
      } catch {
        // '%E0%A4%A'처럼 풀 수 없는 인코딩은 URIError가 납니다. 화면이 죽지 않게 없는 주소로 봅니다.
        return null;
      }
    } else if (part !== value) return null;
  }
  return params;
}

const ParamsContext = createContext<Record<string, string>>({});
export const ParamsProvider = ({
  params,
  children,
}: {
  params: Record<string, string>;
  children: ReactNode;
}) => <ParamsContext value={params}>{children}</ParamsContext>;

export function useParam(name: string) {
  // 없는 매개변수는 빈 문자열입니다.
  return use(ParamsContext)[name] ?? '';
}

type LinkProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> & { to: string };

/** 앱 안 이동 링크. 실제 <a href="#/…">라 새 탭 열기·복사도 됩니다. */
export function Link({ to, children, ...rest }: LinkProps) {
  return (
    // 해시 주소를 href로 써서 일반 링크처럼 새 탭 열기·주소 복사가 됩니다.
    <a href={`#${to}`} {...rest}>
      {children}
    </a>
  );
}
