// 웹 데모용 터치 당김(당겨서 새로 고침)입니다. react-native-web의 RefreshControl은 당김을 처리하지 않아 직접 만듭니다.
// RefreshButton이 버튼 바로 뒤에 그리므로, 버튼이 있는 화면은 모두 당김이 버튼과 같은 refresh를 부릅니다.
// 터치 이벤트만 들으므로 마우스 휠·트랙패드 스크롤은 당김이 되지 않습니다.

import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ActivityIndicator } from 'react-native';
import { createPull, PULL_THRESHOLD } from '../lib/pull';
import { useColors } from './colors';
import { AppIcon } from './icon';
import { RefreshCw } from './icons';

const SIZE = 44;

export const WebPull = ({
  refreshing,
  refresh,
}: {
  refreshing: boolean;
  refresh: () => Promise<void>;
}) => {
  const colors = useColors();
  const anchor = useRef<HTMLSpanElement>(null);
  const [pull, setPull] = useState(0);
  // 버튼으로 새로 고칠 때는 버튼의 돌림표만 보이게, 당겨서 시작한 새로 고침만 위쪽 표시를 남깁니다.
  const [pulled, setPulled] = useState(false);
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const run = useEffectEvent(() => {
    setPulled(true);
    void refresh().finally(() => setPulled(false));
  });

  useEffect(() => {
    // 브라우저 기본 당김(페이지 전체 다시 읽기)과 겹치지 않게 합니다. 화면마다 켜므로 되돌리지 않습니다.
    document.documentElement.style.overscrollBehaviorY = 'contain';
    document.body.style.overscrollBehaviorY = 'contain';

    const tracker = createPull();
    const start = (event: TouchEvent) => {
      const touch = event.touches[0];
      // 바로 앞 형제가 새로 고침 버튼입니다(RefreshButton이 그렇게 그림).
      const button = anchor.current?.previousElementSibling;
      if (!touch || !button || !(event.target instanceof Element)) return;
      // 탭·스택에 남아 있는 다른 화면의 버튼은 숨겨졌거나 가려져 있습니다. 버튼이 실제로 보이는 화면만 당김을 받습니다.
      const box = button.getBoundingClientRect();
      const top = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
      if (!top || !button.contains(top)) return;
      tracker.begin(event.touches.length, touch.clientX, touch.clientY, event.target);
    };
    const move = (event: TouchEvent) => {
      const touch = event.touches[0];
      if (touch) setPull(tracker.move(touch.clientX, touch.clientY));
    };
    const end = () => {
      if (tracker.end()) run();
      setPull(0);
    };

    // 스크롤을 막지 않으므로 passive로 듣습니다(기본 당김은 overscroll-behavior로 끔).
    document.addEventListener('touchstart', start, { passive: true });
    document.addEventListener('touchmove', move, { passive: true });
    document.addEventListener('touchend', end);
    document.addEventListener('touchcancel', end);
    return () => {
      document.removeEventListener('touchstart', start);
      document.removeEventListener('touchmove', move);
      document.removeEventListener('touchend', end);
      document.removeEventListener('touchcancel', end);
    };
  }, []);

  const busy = pulled && refreshing;
  // 새로 고치는 동안에는 임계 위치에 머뭅니다.
  const offset = busy ? PULL_THRESHOLD : pull;

  return (
    <>
      <span ref={anchor} hidden />
      {/* 스크롤 영역에 잘리지 않게 body에 그립니다. 진행·결과는 버튼의 status 영역이 읽어 주므로 장식입니다. */}
      {createPortal(
        <div
          aria-hidden="true"
          data-pull-indicator={busy ? 'refreshing' : offset > 0 ? 'pulling' : 'idle'}
          style={{
            position: 'fixed',
            top: 0,
            left: '50%',
            zIndex: 1000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: SIZE,
            height: SIZE,
            borderRadius: SIZE / 2,
            backgroundColor: colors.surface,
            boxShadow: '0 1px 4px rgba(0, 0, 0, 0.25)',
            pointerEvents: 'none',
            opacity: Math.min(1, offset / PULL_THRESHOLD),
            transform: `translate(-50%, ${offset - SIZE}px)`,
            // 손가락을 따라갈 때는 바로, 놓았을 때만 부드럽게 돌아갑니다(움직임 줄이기 설정이면 바로).
            transition: offset === 0 && !reduced ? 'transform 0.2s, opacity 0.2s' : 'none',
          }}
        >
          {/* 움직임 줄이기 설정이면 돌림표 대신 멈춘 아이콘만 보여 줍니다. */}
          {busy && !reduced ? (
            <ActivityIndicator color={colors.ink} aria-hidden />
          ) : (
            // 당긴 만큼 돌려 임계까지 얼마나 남았는지 보여 줍니다.
            <span
              style={{
                display: 'flex',
                transform: reduced ? undefined : `rotate(${offset * 4}deg)`,
              }}
            >
              <AppIcon icon={RefreshCw} color="ink" size={22} strokeWidth={1.75} />
            </span>
          )}
        </div>,
        document.body,
      )}
    </>
  );
};
