import type { ReactNode } from 'react';

export function Loading({ label = '불러오는 중입니다' }: { label?: string }) {
  return (
    <p className="state" role="status">
      {label}…
    </p>
  );
}

/** 화면을 옮기며 그 화면의 코드를 받는 동안 보이는 로딩 표시(가는 선 + 글자). */
export function PageLoading() {
  return (
    <div className="page-loading" role="status">
      <span className="page-loading__bar" aria-hidden="true" />
      <p className="state">불러오는 중입니다…</p>
    </div>
  );
}

export function ErrorState({ error }: { error: unknown }) {
  const message = error instanceof Error ? error.message : '알 수 없는 오류가 났습니다.';
  return (
    <p className="state state--error" role="alert">
      {message}
    </p>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="state">{children}</p>;
}
