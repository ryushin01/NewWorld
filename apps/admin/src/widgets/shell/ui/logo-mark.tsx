/** 직접 그린 로고: 붉은 칸의 흰 N과 비스듬한 획. 이름은 옆 링크가 읽으므로 장식입니다. */
export function LogoMark() {
  return (
    <svg className="logo-mark" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      {/* 흰 N 글자 */}
      <path d="M12 40 V14 h5 l13 17 V14 h5 v26 h-5 L17 23 v17 z" fill="currentColor" />
      {/* 비스듬한 획 */}
      <path d="M27 9 L33 3" stroke="currentColor" strokeWidth="3" strokeLinecap="square" />
    </svg>
  );
}
