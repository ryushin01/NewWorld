// 장소 만들기·고치기 폼입니다. 위치는 지도에서 정해 오고 여기서는 이름·분류·태그·메모를 적습니다.

import { zodResolver } from '@hookform/resolvers/zod';
import * as Haptics from 'expo-haptics';
import { Controller, useForm } from 'react-hook-form';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { toast } from 'sonner-native';
import { View, XStack, YStack } from 'tamagui';
import { KIND_META, PLACE_KINDS, useSavePlace } from '@/entities/place';
import { savedMessage, type Place, type PlaceInput } from '@/shared/api';
import { LIMITS } from '@/shared/config';
import {
  fieldErrorMessage,
  formatCoordinate,
  toErrorMessage,
  useSubmitLock,
  useUnsavedGuard,
} from '@/shared/lib';
import { AppIcon, AppText, StickyBottomCta, Chip, Field, TagInput, MapPin } from '@/shared/ui';
import { placeSchema } from '../model/schema';

type PlaceFormProps = {
  placeId?: string;
  initial: PlaceInput;
  onSaved: (place: Place) => void;
};

export const PlaceForm = ({ placeId, initial, onSaved }: PlaceFormProps) => {
  const save = useSavePlace(placeId);
  const {
    control,
    handleSubmit,
    // isDirty는 처음 값에서 하나라도 바뀌었는지입니다. 나가기 전 확인 창을 띄울지 정합니다.
    formState: { isDirty },
  } = useForm<PlaceInput>({
    resolver: zodResolver(placeSchema),
    defaultValues: initial,
  });
  const allowLeave = useUnsavedGuard(isDirty);
  // 위치는 이 폼에서 바꾸지 않으므로 초기값을 그대로 보여 줍니다.
  const { latitude, longitude, address } = initial;

  // isPending은 다음 렌더에야 바뀌어 빠른 두 번 누름을 막지 못하므로 ref로 잠급니다.
  // 저장하면 화면을 떠나므로 실패했을 때만 풉니다.
  const lock = useSubmitLock();
  // handleSubmit(…)은 검사를 거친 뒤 안의 함수를 부르는 새 함수를 돌려줍니다. 끝의 ()로 바로 실행합니다.
  const submit = () =>
    handleSubmit((data) => {
      if (!lock.take()) return;
      save.mutate(data, {
        onSuccess: (place) => {
          // 저장 성공을 진동으로도 알립니다.
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          toast.success(savedMessage('장소'));
          // 확인 창 없이 나가도록 먼저 풀어 줍니다.
          allowLeave();
          onSaved(place);
        },
        onError: (error) => {
          lock.release();
          toast.error(toErrorMessage(error, '장소를 저장하지 못했습니다.'));
        },
      });
    })();

  return (
    <View flex={1}>
      {/* 키보드가 열려도 입력 중인 칸이 가려지지 않게 스크롤합니다. bottomOffset은 아래 버튼 높이만큼입니다. */}
      <KeyboardAwareScrollView
        bottomOffset={96}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ padding: 20, gap: 24 }}
      >
        <XStack gap={10} backgroundColor="brandSoft" padding={14} borderRadius={6}>
          <AppIcon icon={MapPin} size={20} color="brandText" strokeWidth={1.75} />
          <YStack flex={1}>
            <AppText>{address || '주소 정보 없음'}</AppText>
            <AppText size="caption" tone="muted">
              위도·경도 {formatCoordinate(latitude, longitude)}
            </AppText>
          </YStack>
        </XStack>
        <Controller
          control={control}
          name="kind"
          render={({ field }) => (
            <YStack gap={8}>
              <AppText size="caption" tone="muted" bold>
                분류 (필수)
              </AppText>
              <XStack gap={8} accessibilityRole="radiogroup">
                {PLACE_KINDS.map((kind) => (
                  <Chip
                    key={kind}
                    testID={`kind-${kind}`}
                    label={KIND_META[kind].label}
                    selected={field.value === kind}
                    onPress={() => field.onChange(kind)}
                  />
                ))}
              </XStack>
            </YStack>
          )}
        />
        <Controller
          control={control}
          name="name"
          render={({ field, fieldState }) => (
            <Field
              testID="place-name"
              label="장소 이름"
              required
              placeholder="예: 이름 모를 고분군"
              maxLength={LIMITS.title}
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={fieldState.error?.message}
            />
          )}
        />
        <Controller
          control={control}
          name="tags"
          render={({ field, fieldState }) => (
            <TagInput
              label="태그"
              placeholder="예: 신전, 잉카"
              value={field.value}
              onChange={field.onChange}
              testID="place-tag"
              maxItems={LIMITS.tags}
              maxLength={LIMITS.tagLength}
              // 태그는 배열 칸이라 오류가 원소마다 들어올 수 있어 공용 도우미로 첫 문구를 꺼냅니다.
              error={fieldErrorMessage(fieldState.error)}
            />
          )}
        />
        <Controller
          control={control}
          name="memo"
          render={({ field, fieldState }) => (
            <Field
              testID="place-memo"
              label="메모"
              multiline
              placeholder="찾아가는 길, 입장 방법, 주의할 점 등"
              maxLength={LIMITS.longText}
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={fieldState.error?.message}
            />
          )}
        />
      </KeyboardAwareScrollView>
      <StickyBottomCta
        testID="place-save"
        label="저장하기"
        loading={save.isPending}
        onPress={submit}
      />
    </View>
  );
};
