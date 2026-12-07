import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';

/** 화면 전환 없이 바뀐 결과(저장했습니다 등)를 스크린 리더에 알리는 role="status" 영역. */
const AnnounceContext = createContext<(message: string) => void>(() => {});

export function AnnouncerProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState('');
  // useCallback으로 함수 모양을 고정해, 이 함수를 쓰는 화면이 알림 때문에 다시 그려지지 않게 합니다.
  const announce = useCallback((next: string) => {
    // 같은 문장도 다시 읽히도록 비웠다가 잠시 뒤 넣습니다.
    // 문구를 비우면 영역이 바뀐 것으로 인식돼, 같은 문장도 스크린 리더가 다시 읽습니다.
    setMessage('');
    window.setTimeout(() => setMessage(next), 30);
  }, []);
  return (
    <AnnounceContext value={announce}>
      {children}
      {/* role="status"(polite): 사용자가 하던 일을 끊지 않고 문구가 바뀌면 읽어 줍니다. */}
      <div className="toast" role="status" aria-live="polite">
        {/* 빈 문구일 때는 글을 그리지 않아 화면에 빈 알림이 남지 않습니다. */}
        {message ? <p className="toast__text">{message}</p> : null}
      </div>
    </AnnounceContext>
  );
}

export const useAnnounce = () => useContext(AnnounceContext);
