# 디자인 시스템

토큰은 `tamagui.config.ts`, 공용 컴포넌트는 `src/shared/ui`, 컴포넌트 카탈로그는 Storybook(`EXPO_PUBLIC_STORYBOOK_ENABLED=true pnpm start` 뒤 앱의 `/storybook`, 웹 Storybook은 `pnpm run build:storybook`)에 있습니다. 디자인 기준 요약은 `docs/DEVELOPMENT.md`의 '디자인 기준'.

## 색 토큰(`lightPalette`, 어두운 화면용 짝 있음)

| 용도           | 토큰                                                                                           |
| -------------- | ---------------------------------------------------------------------------------------------- |
| 실존 유적      | `brand`(`#c2792b`, 사암색), `brandText`(작은 글자용), `brandSoft`, `brandBanner`               |
| 환상 세계      | `fantasy`(`#7a5af8`, 보라), `fantasyText`, `fantasySoft`                                       |
| 글자·면·선     | `ink`, `inkPressed`, `text`, `muted`, `line`, `surface`, `surfaceMuted`, `danger`              |
| 기념 뱃지 등급 | `badgeCommon`~`badgeMythic`(테두리·아이콘)와 `badge*Soft`(바탕), 일반·고급·희귀·영웅·전설·신화 |

작은 글자에는 `brand` 대신 `brandText`, 환상 세계 글자는 `fantasyText`를 씁니다(대비 4.5:1 이상). 글꼴은 굵기가 하나라 `fontWeight`를 더하지 않고 제목 글꼴로 구분합니다(`src/shared/ui/fonts.ts`, `typography.tsx`).

## 공용 컴포넌트(`src/shared/ui`)

`button`, `chip`, `field`, `header`, `list-row`, `state-view`, `sticky-bottom-cta`, `pressable`, `typography`, `icon`(아이콘은 `icons.ts`에서 하나씩 가져와 `@/shared/ui`로 씀, 패키지 입구 가져오기는 ESLint가 막음), 웹 접근성 변환 `web-a11y.ts`. 대부분 `*.stories.tsx` 스토리가 있고 웹 Storybook의 axe가 위반이면 실패합니다.

## 접근성 규칙

- `accessibilityRole`·레이블을 먼저 쓰고, 웹에서는 `web-a11y.ts`가 `role`·`aria-*`로 바꿉니다
- 웹은 Tab 초점·Enter·Space·`:focus-visible` 표시를 줍니다
- 어드민(`apps/admin`)은 CSS 파일(`src/app/styles/*.css`)을 쓰며 클래스는 BEM 소문자, Stylelint(`pnpm run lint:css`)가 검사합니다
