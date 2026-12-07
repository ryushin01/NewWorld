import * as Clipboard from 'expo-clipboard';
import { Modal } from 'react-native';
import { toast } from 'sonner-native';
import { View, YStack } from 'tamagui';
import { formatRecoveryCode } from '@/shared/lib';
import { AppIcon, AppText, Button, KeyRound } from '@/shared/ui';
import { useRecoveryCodeStore } from '../model/recovery-store';

/** 발급한 복구 코드를 한 번만 보여 주는 창입니다. 닫으면 다시 볼 수 없으므로 "보관했어요"를 눌러야 닫힙니다. */
export const RecoveryCodeModal = () => {
  // Zustand는 고른 값(selector)이 바뀔 때만 다시 그립니다. 필요한 값만 하나씩 고릅니다.
  const code = useRecoveryCodeStore((state) => state.code);
  const clear = useRecoveryCodeStore((state) => state.clear);
  // 읽기 쉽게 하이픈으로 나눈 코드입니다(코드가 없으면 빈 글자).
  const formatted = code ? formatRecoveryCode(code) : '';
  // 클립보드에는 하이픈이 든 보기 좋은 형태로 복사합니다.
  const copy = async () => {
    await Clipboard.setStringAsync(formatted);
    toast.success('복구 코드를 복사했습니다.');
  };
  return (
    <Modal
      // 코드가 있을 때만 창이 보입니다.
      visible={code !== null}
      transparent
      animationType="fade"
      // Android 뒤로 버튼으로 닫히지 않게 합니다(실수로 코드를 잃지 않게).
      onRequestClose={() => undefined}
    >
      <View
        flex={1}
        // 뒤 화면이 비치는 반투명 어두운 바탕입니다.
        backgroundColor="rgba(0,0,0,0.6)"
        alignItems="center"
        justifyContent="center"
        padding={16}
        // iOS에서 창 뒤의 화면을 낭독기가 읽지 않게 합니다.
        accessibilityViewIsModal
      >
        <YStack
          testID="recovery-code-modal"
          width={360}
          maxWidth="100%"
          backgroundColor="surface"
          borderRadius={20}
          padding={24}
          gap={16}
        >
          <YStack alignItems="center" gap={8}>
            <AppIcon icon={KeyRound} size={36} color="brandText" strokeWidth={1.75} />
            <AppText size="headline" textAlign="center" accessibilityRole="header">
              복구 코드를 보관하세요
            </AppText>
            <AppText textAlign="center">
              비밀번호를 잊었을 때 이 코드로만 다시 설정할 수 있습니다. 지금 한 번만 보여 드립니다.
            </AppText>
          </YStack>
          <View
            // 코드 상자의 바탕색입니다. 아래 accessible로 한 덩어리로 읽힙니다.
            backgroundColor="brandSoft"
            borderRadius={12}
            paddingVertical={16}
            alignItems="center"
            accessible
            // 화면 낭독기가 코드를 한 단어로 읽지 않고 글자 하나씩 읽도록 글자 사이에 공백을 넣습니다.
            accessibilityLabel={`복구 코드 ${[...formatted].join(' ')}`}
          >
            {/* 영문·숫자라 라틴 글꼴(latin)과 넓은 자간으로 헷갈리지 않게 보여 줍니다. */}
            <AppText testID="recovery-code" size="headline" latin letterSpacing={2}>
              {formatted}
            </AppText>
          </View>
          <AppText size="caption" tone="muted">
            메모 앱이나 비밀번호 관리 앱처럼 나만 볼 수 있는 곳에 적어 두세요. 코드를 쓰면 새 코드가
            발급되고, MY에서 다시 발급할 수도 있습니다.
          </AppText>
          <Button testID="recovery-code-copy" variant="outline" label="코드 복사" onPress={copy} />
          {/* 저장소를 비우면 code가 null이 되어 창이 닫힙니다. */}
          <Button testID="recovery-code-done" label="보관했어요" onPress={clear} />
        </YStack>
      </View>
    </Modal>
  );
};
