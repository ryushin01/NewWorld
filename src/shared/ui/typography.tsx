// 앱의 모든 글자를 그리는 AppText입니다. 글꼴·색·크기 단계를 한곳에서 정합니다.

import { Platform } from 'react-native';
import { styled, Text, type GetProps } from 'tamagui';
import { FONT } from './fonts';
import { toAriaProps } from './web-a11y';

/** Tamagui 3의 숫자 lineHeight는 글자 크기에 곱하는 배수이므로 픽셀은 '22px'처럼 문자열로 적습니다. */
const AppTextFrame = styled(Text, {
  name: 'AppText',
  fontFamily: FONT.body,
  color: 'text',
  fontSize: 15,
  lineHeight: '22px',
  // variants는 "이름 붙인 스타일 묶음"입니다. `<AppText tone="muted" size="caption">`처럼 고르면 그 스타일이 붙습니다.
  variants: {
    tone: {
      default: { color: 'text' },
      ink: { color: 'ink' },
      muted: { color: 'muted' },
      // brand 색(#c2792b)은 작은 글자에서 대비 4.5:1이 안 나와, 글자에는 더 진한 brandText를 씁니다.
      brand: { color: 'brandText' },
      danger: { color: 'danger' },
      inverse: { color: 'surface' },
    },
    size: {
      caption: { fontSize: 13, lineHeight: '18px' },
      body: { fontSize: 15, lineHeight: '22px' },
      row: { fontSize: 17, lineHeight: '24px' },
      // 제목은 NewWorld Title(한글재민체 바탕) 글꼴입니다. 굵기가 하나뿐이라 fontWeight를 더하지 않습니다
      // (더하면 Android가 가짜로 굵게 그려 번집니다).
      title: { fontSize: 19, lineHeight: '28px', fontFamily: FONT.heading, color: 'ink' },
      headline: { fontSize: 24, lineHeight: '34px', fontFamily: FONT.heading, color: 'ink' },
    },
    // 본문 글꼴(유앤피플 고딕)도 굵기가 하나라, 굵은 본문은 제목 글꼴로 바꿔 구분합니다.
    bold: { true: { fontFamily: FONT.heading } },
    // 여행지 영문 원어명처럼 라틴 문자로만 된 짧은 이름에 쓰는 Della Respira 글꼴입니다.
    latin: { true: { fontFamily: FONT.latin, letterSpacing: 0.5 } },
    // as const로 값이 바뀌지 않음을 알려야 Tamagui가 variant 이름을 정확한 타입으로 추론합니다.
  } as const,
});

/**
 * 웹: 제목(header)·알림(liveRegion) 같은 accessibility* 속성을 role·aria-*로 바꿉니다(web-a11y.ts).
 * props에 담겨 온 ref도 toAriaProps가 건드리지 않고 그대로 넘깁니다(React 19의 ref prop).
 */
const WebAppText = (props: GetProps<typeof AppTextFrame>) => (
  <AppTextFrame {...toAriaProps(props)} />
);

export const AppText = (Platform.OS === 'web' ? WebAppText : AppTextFrame) as typeof AppTextFrame;
