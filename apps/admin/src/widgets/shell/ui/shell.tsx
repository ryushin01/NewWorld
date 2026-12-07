import { useCallback, useRef, useState, type ReactNode } from 'react';
import type { AdminSession } from '@admin/shared/api';
import { APP_DEMO_URL } from '@admin/shared/config/env';
import { Link, usePath } from '@admin/shared/lib';
import { Arrow, Button, Dialog, Marquee } from '@admin/shared/ui';
import { useReports } from '@admin/entities/report';
import { DemoReset } from '@admin/features/demo-reset';
import { useSignOut } from '@admin/features/sign-in';
import { NAV_ITEMS } from '../model/nav';
import { LogoMark } from './logo-mark';

const RAIL_TEXT =
  'NewWorld is an atlas of myths, legends and history.  -  "신세계" 운영 어드민  -  ';

/** 본문(#main)으로 초점을 옮깁니다. */
function focusMain() {
  document.getElementById('main')?.focus();
}

/** 로그인한 화면의 틀: 붉은 테두리, 왼쪽 세로 띠(로고·흐르는 글자), 칸으로 나뉜 머리, 전체 화면 메뉴. */
export function Shell({ session, children }: { session: AdminSession; children: ReactNode }) {
  const path = usePath();
  const [menuOpen, setMenuOpen] = useState(false);
  // 메뉴 링크로 화면을 옮기는 중인지. 그때는 메뉴가 닫혀도 메뉴 버튼으로 초점을 돌려주지 않습니다(새 화면 제목으로 감).
  const navigating = useRef(false);
  const signOut = useSignOut();
  const reports = useReports();
  // 처리 대기 신고 수(머리의 숫자 배지)
  const open = reports.data?.filter((report) => report.status === 'open').length ?? 0;
  // useCallback: 다시 그려도 같은 함수를 넘겨, Dialog가 불필요하게 바뀌었다고 보지 않게 합니다.
  const closeMenu = useCallback(() => setMenuOpen(false), []);
  // 대화상자가 닫힌 뒤 초점을 메뉴 버튼으로 돌려줄지 정합니다. 링크로 이동하며 닫혔으면 false이고, 한 번 읽으면 표시를 되돌립니다.
  const restore = useCallback(() => {
    const restoreFocus = !navigating.current;
    navigating.current = false;
    return restoreFocus;
  }, []);

  return (
    <div className="frame">
      <a
        // 키보드 사용자가 반복되는 머리·메뉴를 건너뛰고 본문으로 가는 링크입니다.
        className="skip-link"
        href="#main"
        // 해시 라우터라 기본 동작(#main으로 이동)을 막고 본문에 직접 초점을 줍니다.
        onClick={(event) => {
          event.preventDefault();
          focusMain();
        }}
      >
        본문 바로가기
      </a>
      {/* 왼쪽 세로 띠: 로고와 흐르는 글자(장식) */}
      <aside className="rail">
        <Link to="/dashboard" className="rail__logo" aria-label="신세계 로고, 대시보드로">
          <LogoMark />
        </Link>
        <Marquee vertical text={RAIL_TEXT} className="rail__marquee" />
      </aside>
      <header className="topbar">
        <Link
          to="/dashboard"
          className="topbar__cell topbar__wordmark"
          // 화면 글자는 aria-hidden이라 링크 이름을 aria-label로 줍니다.
          aria-label="NEWWORLD 신세계 운영 어드민 대시보드"
        >
          <span aria-hidden="true">NEWWORLD</span>
        </Link>
        <button
          type="button"
          className="topbar__cell topbar__menu"
          // 이 버튼이 대화상자(전체 메뉴)를 연다는 것과 열린 상태를 스크린 리더에 알립니다.
          aria-haspopup="dialog"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen(true)}
        >
          <span className="topbar__lines" aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
          <span className="topbar__menu-text">Menu</span>
          {/* 화면에는 안 보이고 낭독기에만 읽히는 버튼 이름입니다. */}
          <span className="visually-hidden">전체 메뉴 열기</span>
        </button>
        <nav className="topbar__quick" aria-label="바로가기">
          {/* aria-current="page": 지금 보고 있는 화면의 링크임을 알립니다. */}
          <Link to="/reports" aria-current={path.startsWith('/reports') ? 'page' : undefined}>
            Reports
            {/* 영문 글자 뒤에 한국어 이름과 대기 건수를 낭독기에만 덧붙입니다. */}
            <span className="visually-hidden"> 신고 처리, 대기 {open}건</span>
            {/* 숫자 배지는 위에서 읽어 주므로 낭독하지 않습니다. */}
            <span className="topbar__count" aria-hidden="true">
              {open}
            </span>
          </Link>
          <Link
            to="/destinations"
            aria-current={path.startsWith('/destinations') ? 'page' : undefined}
          >
            Destinations<span className="visually-hidden"> 여행지</span>
            <Arrow external />
          </Link>
          {/* 새 창으로 열리는 외부 링크입니다. rel="noreferrer"로 열린 쪽이 원래 창을 건드리지 못하게 합니다. */}
          <a href={APP_DEMO_URL} target="_blank" rel="noreferrer">
            App demo<span className="visually-hidden"> 앱 웹 데모, 새 창</span>
            <Arrow external />
          </a>
        </nav>
        <button
          type="button"
          className="topbar__cell topbar__signout"
          // 로그아웃하면 캐시를 비우고 세션을 지워 로그인 화면으로 돌아갑니다.
          onClick={() => signOut.mutate()}
        >
          {/* 데모에서는 '나가기', 실제 모드에서는 '로그아웃' 문구를 씁니다. */}
          {session.demo ? 'Exit demo' : 'Sign out'}
          <span className="visually-hidden">{session.demo ? ' 데모 나가기' : ' 로그아웃'}</span>
          <Arrow external />
        </button>
      </header>
      {/* 데모 모드에서만 위쪽에 안내 띠와 초기화 버튼을 보여 줍니다. */}
      {session.demo ? (
        <aside className="strip" aria-label="데모 안내">
          <p className="strip__text">
            <span className="strip__dot" aria-hidden="true" />
            데모 모드: 시드 데이터로 동작하며 바꾼 내용은 이 브라우저에만 저장됩니다.
          </p>
          <DemoReset />
        </aside>
      ) : null}
      {/* tabIndex={-1}: Tab 순서에는 넣지 않고 코드(본문 바로가기)로만 초점을 받게 합니다. */}
      <main id="main" tabIndex={-1} className="main">
        {children}
      </main>
      <footer className="footer">
        <p className="footer__brand" aria-hidden="true">
          NEWWORLD
        </p>
        <p className="footer__copy">
          Copyright
          <br />
          NewWorld Project.
          <br />
          All Rights Reserved.
        </p>
      </footer>
      <Dialog
        // 전체 메뉴를 대화상자로 엽니다. Escape로 닫기와 초점 관리는 Dialog가 맡습니다.
        open={menuOpen}
        title="전체 메뉴"
        onClose={closeMenu}
        className="menu-dialog"
        shouldRestoreFocus={restore}
      >
        <nav aria-label="전체 메뉴">
          <ul className="menu">
            {/* 메뉴 표(NAV_ITEMS)대로 항목을 만듭니다. */}
            {NAV_ITEMS.map((item, index) => (
              <li
                key={item.to}
                className="menu__item"
                // 메뉴 항목이 차례로 나타나도록 조금씩 늦춥니다.
                style={{ transitionDelay: `${index * 60}ms` }}
              >
                <Link
                  to={item.to}
                  className="menu__link"
                  // 지금 있는 화면의 메뉴 항목을 낭독기에 알립니다(하위 주소 포함).
                  aria-current={path.startsWith(item.to) ? 'page' : undefined}
                  onClick={() => {
                    // 새 화면으로 가는 중이니, 닫힌 뒤 메뉴 버튼으로 초점을 돌리지 않습니다.
                    navigating.current = true;
                    setMenuOpen(false);
                  }}
                >
                  {/* 영문 이름은 장식이라 낭독하지 않고 한국어 이름만 읽습니다. */}
                  <span className="menu__en" aria-hidden="true">
                    {item.en}
                  </span>
                  <span className="menu__ko">{item.ko}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="menu__footer">
          <Button
            onClick={() => {
              navigating.current = true;
              setMenuOpen(false);
              signOut.mutate();
            }}
          >
            {session.demo ? '데모 나가기' : '로그아웃'}
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
