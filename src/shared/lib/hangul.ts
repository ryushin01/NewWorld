// 한글 초성 검색. 'ㅍㄹㅁㄷ'를 치면 '피라미드'가 나오고, 치는 중인 마지막 글자도 맞춰 줍니다.
// 유니코드에서 한글 음절(가~힣)은 초성·중성·종성 순서로 규칙 있게 놓여 있어 계산으로 분해할 수 있습니다.

/** '가'(U+AC00)와 '힣'(U+D7A3). 이 사이가 완성형 한글 음절 11,172자입니다. */
const SYLLABLE_FIRST = 0xac00;
const SYLLABLE_LAST = 0xd7a3;
/** 초성 하나에 딸린 음절 수(중성 21 × 종성 28 = 588). 이 수로 나누면 초성 번호가 나옵니다. */
const PER_INITIAL = 588;
/** 중성 하나에 딸린 음절 수(종성 28). 이 수로 나눈 몫이 같으면 초성과 중성이 같은 글자입니다. */
const PER_MEDIAL = 28;
/** 초성 19개를 유니코드 순서대로. `[...'문자열']`은 글자 하나씩 나눠 배열로 만듭니다. */
const INITIALS = [...'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'];

/** '가'로부터 몇 번째 음절인지. 한글 음절이 아니면 null입니다. */
const syllableIndex = (char: string) => {
  const code = char.charCodeAt(0);
  return code >= SYLLABLE_FIRST && code <= SYLLABLE_LAST ? code - SYLLABLE_FIRST : null;
};

/** 음절을 588로 나눈 몫이 초성 번호입니다. Math.floor는 소수점 아래를 버립니다. */
export const initialOf = (char: string) => {
  const index = syllableIndex(char);
  return index === null ? char : INITIALS[Math.floor(index / PER_INITIAL)];
};

/**
 * 받침에 따라 조사를 골라 붙입니다. '여정' + '을/를' → '여정을', '장소' + '을/를' → '장소를'.
 * 음절 번호를 28로 나눈 나머지가 종성 번호(0이면 받침 없음)입니다.
 * 한글로 끝나지 않는 말(영문·숫자)은 읽는 법을 알 수 없어 '을(를)'처럼 둘 다 적습니다.
 */
export const withParticle = (word: string, pair: '을/를' | '은/는') => {
  const [closed, open] = pair.split('/');
  const index = syllableIndex(word.slice(-1));
  if (index === null) return `${word}${closed}(${open})`;
  return `${word}${index % PER_MEDIAL ? closed : open}`;
};

const charMatches = (textChar: string, termChar: string, typing: boolean) => {
  // 같은 글자면 당연히 맞습니다.
  if (textChar === termChar) return true;
  // 검색어 글자가 초성(ㅍ)이면 본문 글자의 초성과 비교합니다.
  if (INITIALS.includes(termChar)) return initialOf(textChar) === termChar;
  // 아래 "치는 중" 규칙은 검색어의 마지막 글자에만 씁니다.
  if (!typing) return false;
  const term = syllableIndex(termChar);
  const text = syllableIndex(textChar);
  // 받침 없는 글자(나머지 0)일 때만 "받침을 더 칠 수 있다"고 봅니다.
  if (term === null || text === null || term % PER_MEDIAL !== 0) return false;
  // 28로 나눈 몫이 같으면 받침만 다른 글자(로 → 론·롱)입니다.
  return Math.floor(text / PER_MEDIAL) === Math.floor(term / PER_MEDIAL);
};

/** 비교 전에 소문자로 바꾸고 모든 공백을 지운 뒤 글자 배열로 만듭니다. /\s+/g는 "공백 여러 개, 전부"라는 뜻입니다. */
const compact = (value: string) => [...value.toLowerCase().replace(/\s+/g, '')];

export const matchesSearch = (text: string, keyword: string) => {
  const term = compact(keyword);
  // 검색어가 비면 모두 보여 줍니다.
  if (term.length === 0) return true;
  const chars = compact(text);
  // 본문의 각 위치에서 검색어 길이만큼 겹쳐 보며 한 글자씩 비교합니다(가장 단순한 부분 문자열 찾기).
  for (let start = 0; start + term.length <= chars.length; start += 1) {
    // every는 모든 원소가 조건을 만족해야 true입니다. 마지막 글자(offset === 길이-1)만 "치는 중"으로 봅니다.
    const matched = term.every((char, offset) =>
      charMatches(chars[start + offset], char, offset === term.length - 1),
    );
    if (matched) return true;
  }
  return false;
};
