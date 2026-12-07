// 컴포넌트 카탈로그(Storybook) 경로. 개발할 때만 씁니다.

import { Redirect } from 'expo-router';
import StorybookUI from '~/.rnstorybook';

/** EXPO_PUBLIC_STORYBOOK_ENABLED=true로 실행했을 때만 컴포넌트 카탈로그를 보여 주고, 아니면 첫 화면으로 보냅니다. */
export default function StorybookRoute() {
  if (process.env.EXPO_PUBLIC_STORYBOOK_ENABLED !== 'true') return <Redirect href="/" />;
  return <StorybookUI />;
}
