// 패키지 입구에서 가져오면 쓰지 않는 기울임꼴(104KB)까지 앱에 들어가므로 굵기 경로(/400Regular)에서 가져옵니다.
import { DellaRespira_400Regular } from '@expo-google-fonts/della-respira/400Regular';
import { useFonts } from 'expo-font';

/**
 * 글꼴 역할. 한글 제목·굵은 본문은 한글재민체 3.0, 본문은 유앤피플 고딕 UNI, 영문 원어명은 Della Respira입니다.
 * 한글재민체는 한글 2,350자만 그리고 나머지는 빈칸입니다. React Native에는 글꼴 대체 목록이 없어,
 * 그린 글자만 남기고 빠진 한글은 유앤피플 고딕으로 채워 한 파일로 합친 NewWorld Title을 씁니다
 * (assets/fonts/newworld-title, scripts/fonts/build-title-font.py). 사용자가 쓴 제목의 드문 글자는 본문 글꼴로 보입니다.
 * 이름은 useFonts에 넘긴 열쇠라 iOS와 Android에서 같습니다.
 */
export const FONT = {
  heading: 'NewWorldTitle_400Regular',
  latin: 'DellaRespira_400Regular',
  body: 'UnpeopleGothicUNI_400Regular',
} as const;

/** 글꼴을 불러오면 true입니다. 실패해도 시스템 글꼴로 계속하도록 true를 돌려줍니다(스플래시에 묶이지 않게). */
export const useAppFonts = () => {
  const [loaded, error] = useFonts({
    // `[식]: 값`은 계산한 이름을 열쇠로 쓰는 문법입니다. require는 Metro가 글꼴 파일을 번들에 넣게 합니다.
    [FONT.heading]: require('../../../assets/fonts/newworld-title/NewWorldTitle-Regular.ttf'),
    [FONT.body]: require('../../../assets/fonts/unpeople-gothic/UnpeopleGothic-UNI.ttf'),
    [FONT.latin]: DellaRespira_400Regular,
  });
  return loaded || !!error;
};
