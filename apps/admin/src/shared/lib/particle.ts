/** '가'(U+AC00)부터 '힣'(U+D7A3)까지가 완성형 한글 음절입니다. */
const SYLLABLE_FIRST = 0xac00;
const SYLLABLE_LAST = 0xd7a3;

/**
 * 받침에 따라 조사를 골라 붙입니다. '샴발라의 문' + '을/를' → '샴발라의 문을', '스톤헨지' + '을/를' → '스톤헨지를'.
 * 음절 번호를 28로 나눈 나머지가 종성 번호(0이면 받침 없음)입니다.
 * 한글로 끝나지 않는 말(영문·숫자)은 읽는 법을 알 수 없어 '을(를)'처럼 둘 다 적습니다.
 */
export const withParticle = (word: string, pair: '을/를' | '은/는') => {
  const [closed, open] = pair.split('/');
  const code = word.charCodeAt(word.length - 1);
  if (!(code >= SYLLABLE_FIRST && code <= SYLLABLE_LAST)) return `${word}${closed}(${open})`;
  return `${word}${(code - SYLLABLE_FIRST) % 28 ? closed : open}`;
};
