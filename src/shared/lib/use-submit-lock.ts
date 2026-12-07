import { useRef } from 'react';

/**
 * 저장 버튼을 빠르게 두 번 눌러도 요청이 한 번만 가도록 잠급니다.
 * mutation의 isPending은 다음 렌더에야 바뀌어, 같은 렌더 안의 두 번째 누름을 막지 못합니다.
 * 성공하면 화면을 떠나는 폼은 실패했을 때만 release로 풉니다.
 */
export const useSubmitLock = () => {
  // ref 값은 바꿔도 다시 그리지 않고, 바꾼 즉시 다음 코드가 새 값을 봅니다.
  const lock = useRef(false);
  return {
    // 잠겨 있으면 false(이번 누름은 무시), 아니면 잠그고 true입니다.
    take: () => {
      if (lock.current) return false;
      lock.current = true;
      return true;
    },
    release: () => {
      lock.current = false;
    },
  };
};
