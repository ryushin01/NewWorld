// 로그인·회원가입·비밀번호 화면들. 폼은 features/auth에 있고 여기서는 화면 틀만 씌웁니다.

import { useMutation } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { type ReactNode } from 'react';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { toast } from 'sonner-native';
import { View, YStack } from 'tamagui';
import {
  ChangePasswordForm,
  RecoverForm,
  ResetRecoveryCodeForm,
  SignInForm,
  SignUpForm,
} from '@/features/auth';
import { backend, type DemoBrowseAccount } from '@/shared/api';
import { toErrorMessage, useSubmitLock } from '@/shared/lib';
import { AppText, Button, Header, useColors } from '@/shared/ui';

/** 키보드가 입력 칸을 가리지 않게 스크롤하는 공용 틀입니다. */
const FormScroll = ({ children }: { children: ReactNode }) => {
  const colors = useColors();
  return (
    <KeyboardAwareScrollView
      // 포커스된 입력 칸과 키보드 사이에 남길 여백입니다.
      bottomOffset={24}
      // 키보드가 열려 있어도 버튼을 한 번만 눌러 바로 동작하게 합니다.
      keyboardShouldPersistTaps="handled"
      // 테마 색(surface)을 따라 배경을 칠해 다크 모드에서도 어울립니다.
      style={{ flex: 1, backgroundColor: colors.surface }}
      contentContainerStyle={{ padding: 24 }}
    >
      {children}
    </KeyboardAwareScrollView>
  );
};

export const SignInPage = () => {
  // 노치·상태 표시줄 높이만큼 위를 비워 화면 위쪽이 가려지지 않게 합니다.
  const { top } = useSafeAreaInsets();
  // isPending은 다음 렌더에야 바뀌므로 빠른 연속 탭은 ref로 막습니다.
  const browsing = useSubmitLock();
  // 데모 둘러보기 로그인. 성공하면 세션이 생겨 루트가 알아서 첫 화면으로 보냅니다.
  const browse = useMutation({
    mutationFn: (account: DemoBrowseAccount) => backend.auth.browse(account),
    // 실패하면 잠금을 풀어 다시 누를 수 있게 합니다.
    onError: (error) => {
      browsing.release();
      toast.error(toErrorMessage(error, '데모를 시작하지 못했습니다.'));
    },
  });
  const startBrowsing = (account: DemoBrowseAccount) => {
    // 이미 시작했으면 무시합니다.
    if (browsing.take()) browse.mutate(account);
  };
  return (
    <View flex={1} paddingTop={top} backgroundColor="surface">
      <FormScroll>
        <YStack alignItems="center" paddingTop={40} paddingBottom={40} gap={8}>
          <Image
            source={require('~/assets/icon.png')}
            style={{ width: 88, height: 88, borderRadius: 20 }}
            accessibilityLabel="신세계 앱 아이콘, 어두운 바탕의 금색 보물 지도"
          />
          <AppText size="headline" accessibilityRole="header">
            신세계
          </AppText>
          <AppText tone="muted">현실의 유적부터 전설의 땅까지</AppText>
        </YStack>
        <SignInForm />
        {/* 데모 모드에서만 둘러보기 버튼과 데모 안내를 보여 줍니다. */}
        {backend.mode === 'demo' ? (
          <YStack backgroundColor="brandSoft" padding={12} borderRadius={6} marginTop={24} gap={10}>
            <AppText size="caption" tone="ink">
              포트폴리오용 데모입니다. 가상 데이터로 동작하며 변경 내용은 이 기기에만 저장됩니다.
            </AppText>
            <Button
              testID="demo-browse"
              label="둘러보기"
              // variables는 지금 보내는 값이라, 누른 버튼에만 돌림표를 보여 줄 수 있습니다.
              loading={browse.isPending && browse.variables === 'guest'}
              // 둘러보기를 시작하는 동안 두 버튼을 모두 막아 중복 로그인을 방지합니다.
              disabled={browse.isPending}
              onPress={() => startBrowsing('guest')}
            />
            <AppText size="caption" tone="ink">
              여행지 55곳을 모두 다녀와 스탬프·뱃지·코스를 채운 계정으로도 볼 수 있습니다.
            </AppText>
            <Button
              testID="demo-browse-master"
              variant="outline"
              label="ryushin0(마스터)로 둘러보기"
              loading={browse.isPending && browse.variables === 'master'}
              disabled={browse.isPending}
              onPress={() => startBrowsing('master')}
            />
          </YStack>
        ) : null}
      </FormScroll>
    </View>
  );
};

export const SignUpPage = () => (
  <View flex={1} backgroundColor="surface">
    <Header title="회원가입" />
    <FormScroll>
      <SignUpForm />
    </FormScroll>
  </View>
);

export const ChangePasswordPage = () => (
  <View flex={1} backgroundColor="surface">
    <Header title="비밀번호 변경" />
    <FormScroll>
      <ChangePasswordForm />
    </FormScroll>
  </View>
);

export const RecoverPage = () => (
  <View flex={1} backgroundColor="surface">
    <Header title="복구 코드로 재설정" />
    <FormScroll>
      <RecoverForm />
    </FormScroll>
  </View>
);

export const ResetRecoveryCodePage = () => (
  <View flex={1} backgroundColor="surface">
    <Header title="복구 코드 다시 발급" />
    <FormScroll>
      <ResetRecoveryCodeForm />
    </FormScroll>
  </View>
);
