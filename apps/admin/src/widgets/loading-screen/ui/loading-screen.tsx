import { useEffect, useState } from 'react';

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
  const [count, setCount] = useState(0);
  const [state, setState] = useState<'counting' | 'leaving' | 'done'>(() =>
    reducedMotion() || seen() ? 'done' : 'counting',
  );

  useEffect(() => {
    if (state !== 'counting') return;
    const start = performance.now();
    let frame = 0;
    // 0.7초 동안 매 프레임 지난 시간의 비율만큼 숫자를 올립니다.
    const tick = (time: number) => {
      const progress = Math.min(1, (time - start) / 700);
      setCount(Math.round(progress * 100));
      if (progress < 1) frame = requestAnimationFrame(tick);
      else setState('leaving');
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [state]);

  useEffect(() => {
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

  if (state === 'done') return null;
  return (
    <div className={`loading${state === 'leaving' ? ' is-leaving' : ''}`} aria-hidden="true">
      <p className="loading__logo">NEWWORLD</p>
      <p className="loading__count">{count}</p>
    </div>
  );
}
