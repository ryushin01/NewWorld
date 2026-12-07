import { useColorScheme } from 'react-native';
// `~/`는 저장소 맨 위를 가리키는 경로 별칭입니다(tsconfig.json의 paths).
import { darkPalette, lightPalette } from '~/tamagui.config';

/** keyof typeof는 "이 객체의 열쇠 이름들"을 타입으로 만듭니다('ink' | 'surface' | …). */
export type ColorName = keyof typeof lightPalette;

/**
 * 스타일 값이 아닌 곳(아이콘, 돌림표, 내비게이션)에 쓰는 지금 모드의 실제 색 값 표입니다.
 * useColorScheme은 기기의 라이트·다크 설정이 바뀌면 다시 그려 줍니다.
 */
export const useColors = () => (useColorScheme() === 'dark' ? darkPalette : lightPalette);
