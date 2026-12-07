import { create } from 'zustand';

/** 방금 발급한 복구 코드. 한 번 보여 준 뒤 지우며 기기에 저장하지 않습니다(메모리의 Zustand 저장소에만). */
type RecoveryCodeState = {
  code: string | null;
  show: (code: string) => void;
  clear: () => void;
};

/** 화면 어디서든 `show(코드)`를 부르면 루트의 RecoveryCodeModal이 열립니다. `set`은 Zustand가 주는 상태 갱신 함수입니다. */
export const useRecoveryCodeStore = create<RecoveryCodeState>((set) => ({
  code: null,
  show: (code) => set({ code }),
  clear: () => set({ code: null }),
}));
