import type { ReactNode } from 'react';
import { Marquee } from './marquee';

/** 화면 머리: 흐르는 글자 띠 + 큰 영문 제목(장식) + 한국어 제목(h1). */
export function PageHead({ en, ko, children }: { en: string; ko: string; children?: ReactNode }) {
  return (
    <header className="page-head">
      {/* 영문 제목을 흐르는 띠로 한 번 더 보여 주는 장식입니다. */}
      <Marquee text={`${en} `} className="page-head__marquee" />
      <div className="page-head__body">
        {/* 큰 영문 제목은 장식이라 낭독하지 않고, 아래 h1이 실제 제목입니다. */}
        <p className="page-head__en" aria-hidden="true">
          {en}
        </p>
        {/* tabIndex={-1}: 화면을 옮긴 뒤 코드로 제목에 초점을 줄 수 있게 합니다(app.tsx). Tab 순서에는 들어가지 않습니다. */}
        <h1 className="page-head__ko" tabIndex={-1} data-page-title>
          {ko}
        </h1>
      </div>
      {/* 검색·버튼 같은 도구가 있을 때만 그립니다. */}
      {children ? <div className="page-head__tools">{children}</div> : null}
    </header>
  );
}
