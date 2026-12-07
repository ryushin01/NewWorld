import { zodResolver } from '@hookform/resolvers/zod';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { toast } from 'sonner-native';
import { View, XStack, YStack } from 'tamagui';
import type { z } from 'zod';
import { ProfileAvatar, useProfile, useUpdateProfile } from '@/entities/profile';
import { FormField, profileSchema } from '@/features/auth';
import type { LocalPhoto } from '@/shared/api';
import { toErrorMessage, useSubmitLock, useUnsavedGuard } from '@/shared/lib';
import { Button, Header, LoadingView, useColors, QueryErrorView } from '@/shared/ui';

type ProfileForm = z.infer<typeof profileSchema>;

const ProfileEditForm = ({
  initial,
}: {
  initial: { nickname: string; name: string; avatarUrl: string | null };
}) => {
  const router = useRouter();
  const colors = useColors();
  const update = useUpdateProfile();
  // 성공하면 화면을 떠나므로 실패할 때만 잠금을 풉니다.
  const lock = useSubmitLock();
  // undefined: 그대로, null: 지움, LocalPhoto: 새 사진. 세 경우를 한 상태로 나타냅니다.
  const [avatar, setAvatar] = useState<LocalPhoto | null | undefined>(undefined);
  const {
    control,
    handleSubmit,
    setFocus,
    // 고친 칸이 있는지 알려 줍니다(나갈 때 확인에 씁니다).
    formState: { isDirty },
  } = useForm<ProfileForm>({
    // 입력값을 Zod 스키마로 검사해 오류를 폼에 넣습니다.
    resolver: zodResolver(profileSchema),
    // 폼의 처음 값은 지금 저장된 프로필입니다.
    defaultValues: { nickname: initial.nickname, name: initial.name },
  });
  // 다른 입력 화면처럼, 고친 내용(사진 포함)을 두고 나가려 하면 먼저 묻습니다.
  const allowLeave = useUnsavedGuard(isDirty || avatar !== undefined);
  // useWatch는 칸 하나의 값만 구독해, 닉네임을 칠 때 미리 보기 글자만 다시 그립니다.
  const typedNickname = useWatch({ control, name: 'nickname' });
  // 미리 보기는 안 건드렸으면 저장된 사진, 지웠으면 없음, 새로 골랐으면 그 사진입니다.
  const preview = avatar === undefined ? initial.avatarUrl : (avatar?.uri ?? null);

  const pick = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      // 사진만 고르게 합니다(동영상 제외).
      mediaTypes: ['images'],
      // 정사각형(1:1)으로 잘라 고르게 합니다.
      allowsEditing: true,
      aspect: [1, 1],
      quality: 1,
    });
    // 선택 창을 그냥 닫았으면 아무것도 바꾸지 않습니다.
    if (result.canceled) return;
    const [asset] = result.assets;
    setAvatar({ uri: asset.uri, width: asset.width, height: asset.height });
  };

  // 검증을 통과했을 때만 이 함수가 불립니다.
  const submit = handleSubmit((data) => {
    if (!lock.take()) return;
    update.mutate(
      // avatar가 undefined면 사진은 그대로, null이면 지우고, 사진이면 새로 올립니다.
      { ...data, avatar },
      {
        onSuccess: () => {
          toast.success('프로필을 저장했습니다.');
          // 저장하고 나가는 것이라 "저장하지 않고 나갈까요" 확인을 건너뜁니다.
          allowLeave();
          router.back();
        },
        onError: (error) => {
          lock.release();
          toast.error(toErrorMessage(error, '프로필을 저장하지 못했습니다.'));
        },
      },
    );
  });

  return (
    <KeyboardAwareScrollView
      // 포커스된 입력 칸과 키보드 사이에 남길 여백입니다.
      bottomOffset={24}
      // 키보드가 열려 있어도 버튼을 한 번만 눌러 바로 동작하게 합니다.
      keyboardShouldPersistTaps="handled"
      style={{ flex: 1, backgroundColor: colors.surface }}
      contentContainerStyle={{ padding: 24, gap: 24 }}
    >
      <YStack alignItems="center" gap={12}>
        <ProfileAvatar nickname={typedNickname || initial.nickname} uri={preview} size={112} />
        {/* 버튼이 글자 폭으로 줄어들지 않도록 가로를 나눠 채웁니다. */}
        <XStack gap={8} alignSelf="stretch">
          <View flex={1}>
            <Button testID="avatar-pick" variant="outline" label="사진 고르기" onPress={pick} />
          </View>
          {/* 사진이 있을 때만 "사진 지우기" 버튼을 보여 줍니다. */}
          {preview ? (
            <View flex={1}>
              <Button
                testID="avatar-remove"
                variant="outline"
                label="사진 지우기"
                // null은 사진을 지우겠다는 뜻입니다.
                onPress={() => setAvatar(null)}
              />
            </View>
          ) : null}
        </XStack>
      </YStack>
      <FormField
        control={control}
        name="nickname"
        // 키보드의 다음 키를 누르면 이름 칸으로 초점을 옮깁니다.
        onNext={() => setFocus('name')}
        label="닉네임"
        kind="nickname"
        hint="여권과 공유 이미지에 보이는 이름입니다. 2~20자"
      />
      <FormField
        control={control}
        name="name"
        label="이름"
        kind="name"
        // 이름은 비워 둘 수 있습니다.
        required={false}
        hint="본인만 볼 수 있습니다."
        // 마지막 칸에서 확인 키를 누르면 바로 저장합니다.
        onSubmit={submit}
      />
      <Button testID="profile-save" label="저장" loading={update.isPending} onPress={submit} />
    </KeyboardAwareScrollView>
  );
};

/** 프로필을 받은 뒤에 폼을 그려, 폼의 처음 값이 받은 프로필이 되게 합니다. */
export const ProfileEditPage = () => {
  const profile = useProfile();
  return (
    <View flex={1} backgroundColor="surface">
      <Header title="프로필 편집" />
      {/* 프로필을 불러온 뒤에야 폼을 그립니다. */}
      {profile.data ? (
        <ProfileEditForm initial={profile.data} />
      ) : profile.isError ? (
        <QueryErrorView
          error={profile.error}
          onRetry={() => profile.refetch()}
          fallback="프로필을 불러오지 못했습니다."
        />
      ) : (
        <LoadingView />
      )}
    </View>
  );
};
