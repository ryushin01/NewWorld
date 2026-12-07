import { useEffect, useState } from 'react';

// 이번 탭에서 시작 화면을 봤다는 표시를 저장하는 키입니다.
const SEEN_KEY = 'newworld-admin.loaded';

/** 운영체제의 "동작 줄이기" 설정을 켰는지 */
const reducedMotion = () =>
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** 이번 탭에서 이미 봤는지(sessionStorage는 탭을 닫으면 지워짐) */
const seen = () => {
  try {
    return sessionStorage.getItem(SEEN_KEY) === '1';
  } catch {
    return false;
  }
};

/**
 * 첫 화면: 가운데 로고와 0→100 숫자가 오른 뒤 위로 걷힙니다.
 * 장식이라 낭독하지 않고, 움직임 줄이기 설정이거나 이번 탭에서 이미 봤으면 건너뜁니다.
 * counting(숫자 오름) → leaving(걷힘) → done(사라짐) 차례로 바뀝니다.
 */
export function LoadingScreen() {
  // 화면에 보이는 숫자(0~100)
  const [count, setCount] = useState(0);
  const [state, setState] = useState<'counting' | 'leaving' | 'done'>(() =>
    // 처음 그릴 때 한 번만 정합니다. 건너뛸 조건이면 바로 끝난 상태로 시작합니다.
    reducedMotion() || seen() ? 'done' : 'counting',
  );

  useEffect(() => {
    // 숫자가 오르는 단계에서만 실행합니다.
    if (state !== 'counting') return;
    // requestAnimationFrame이 주는 time과 같은 기준의 시계입니다.
    const start = performance.now();
    let frame = 0;
    // 0.7초 동안 매 프레임 지난 시간의 비율만큼 숫자를 올립니다.
    const tick = (time: number) => {
      const progress = Math.min(1, (time - start) / 700);
      setCount(Math.round(progress * 100));
      // 끝나지 않았으면 다음 프레임을 예약하고, 끝났으면 걷히는 단계로 넘깁니다.
      if (progress < 1) frame = requestAnimationFrame(tick);
      else setState('leaving');
    };
    frame = requestAnimationFrame(tick);
    // 화면이 사라지면 예약한 프레임을 취소합니다.
    return () => cancelAnimationFrame(frame);
  }, [state]);

  useEffect(() => {
    // 걷히는 단계에서만 실행합니다.
    if (state !== 'leaving') return;
    try {
      sessionStorage.setItem(SEEN_KEY, '1');
    } catch {
      // 저장하지 못해도 다음에 한 번 더 보일 뿐입니다.
    }
    // 걷히는 CSS 전환(0.7초)이 끝나면 없앱니다.
    const timer = window.setTimeout(() => setState('done'), 700);
    return () => window.clearTimeout(timer);
  }, [state]);

  // 끝나면 아무것도 그리지 않습니다.
  if (state === 'done') return null;
  return (
    // is-leaving 클래스가 붙으면 CSS가 위로 걷어 올립니다. aria-hidden: 장식이라 낭독하지 않습니다.
    <div className={`loading${state === 'leaving' ? ' is-leaving' : ''}`} aria-hidden="true">
      <p className="loading__logo">NEWWORLD</p>
      <p className="loading__count">{count}</p>
    </div>
  );
}
