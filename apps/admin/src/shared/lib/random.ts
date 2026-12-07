/**
 * 같은 씨앗이면 같은 수열을 내는 의사 난수(mulberry32). 데모 데이터를 늘 같게 만듭니다.
 * 0 이상 1 미만의 수를 돌려주는 함수를 돌려줍니다(Math.random 대신 씀).
 */
export function seededRandom(seed: number) {
  // >>> 0은 부호 없는 32비트 정수로 바꾸는 관용구입니다.
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
