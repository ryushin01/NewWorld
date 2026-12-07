// 불러오는 중·빈 목록·오류처럼 화면 전체를 차지하는 상태 표시입니다.

import { ActivityIndicator } from 'react-native';
import { YStack } from 'tamagui';
import { toErrorMessage } from '../lib/errors';
import { Button } from './button';
import { useColors } from './colors';
import { AppText } from './typography';

/** 화면 전체에 돌림표만 보여 줍니다. label은 화면 낭독기가 읽는 이름입니다. */
export const LoadingView = ({ label = '불러오는 중입니다.' }: { label?: string }) => {
  const colors = useColors();
  return (
    <YStack flex={1} alignItems="center" justifyContent="center" padding={24} gap={12}>
      {/* 웹에서 role="progressbar"가 되므로 이름을 돌림표 자체에 붙입니다(axe aria-progressbar-name 규칙). */}
      <ActivityIndicator
        color={colors.ink}
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={label}
      />
    </YStack>
  );
};

type MessageViewProps = { message: string; actionLabel?: string; onAction?: () => void };

/** 안내 문장과 선택적인 다시 시도 버튼입니다. 둘 다 있어야 버튼을 그립니다. */
export const MessageView = ({ message, actionLabel, onAction }: MessageViewProps) => (
  <YStack flex={1} alignItems="center" justifyContent="center" padding={32} gap={16}>
    <AppText tone="muted" textAlign="center">
      {message}
    </AppText>
    {actionLabel && onAction ? (
      <Button variant="outline" label={actionLabel} onPress={onAction} />
    ) : null}
  </YStack>
);

type QueryErrorViewProps = { error: unknown; onRetry: () => void; fallback?: string };

/** 조회 오류를 읽기 쉬운 문장으로 바꿔 보여 주고 다시 시도 버튼을 붙입니다. */
export const QueryErrorView = ({ error, onRetry, fallback }: QueryErrorViewProps) => (
  <MessageView
    message={toErrorMessage(error, fallback)}
    actionLabel="다시 시도"
    onAction={onRetry}
  />
);
