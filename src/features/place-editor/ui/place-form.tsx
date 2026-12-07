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

/** 장소 폼. placeId가 있으면 고치기, 없으면 새로 만들기입니다. 저장이 끝나면 onSaved로 알립니다. */
export const PlaceForm = ({ placeId, initial, onSaved }: PlaceFormProps) => {
  // useSavePlace는 만들기·고치기 요청을 하나로 묶은 TanStack Query 변이(mutation)입니다.
  const save = useSavePlace(placeId);
  const {
    control,
    handleSubmit,
    // isDirty는 처음 값에서 하나라도 바뀌었는지입니다. 나가기 전 확인 창을 띄울지 정합니다.
    formState: { isDirty },
  } = useForm<PlaceInput>({
    // Zod 스키마로 검사합니다. 오류 문구는 각 칸의 fieldState.error로 들어옵니다.
    resolver: zodResolver(placeSchema),
    // 고치기면 저장된 장소, 새로 만들면 지도·검색에서 받아 온 값이 시작값입니다.
    defaultValues: initial,
  });
  // 바뀐 내용이 있는 채로 나가려 하면 확인 창을 띄우고, allowLeave로 이를 건너뜁니다.
  const allowLeave = useUnsavedGuard(isDirty);
  // 위치는 이 폼에서 바꾸지 않으므로 초기값을 그대로 보여 줍니다.
  const { latitude, longitude, address } = initial;

  // isPending은 다음 렌더에야 바뀌어 빠른 두 번 누름을 막지 못하므로 ref로 잠급니다.
  // 저장하면 화면을 떠나므로 실패했을 때만 풉니다.
  const lock = useSubmitLock();
  // handleSubmit(…)은 검사를 거친 뒤 안의 함수를 부르는 새 함수를 돌려줍니다. 끝의 ()로 바로 실행합니다.
  const submit = () =>
    handleSubmit((data) => {
      // 이미 저장 중이면 무시합니다.
      if (!lock.take()) return;
      // 저장 요청입니다. 아래 성공·실패 콜백은 이번 호출에만 적용됩니다.
      save.mutate(data, {
        // 저장하면 안내 토스트를 보이고, 부른 쪽(onSaved)이 화면을 닫거나 이동합니다.
        onSuccess: (place) => {
          // 저장 성공을 진동으로도 알립니다.
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          toast.success(savedMessage('장소'));
          // 확인 창 없이 나가도록 먼저 풀어 줍니다.
          allowLeave();
          onSaved(place);
        },
        // 실패하면 잠금을 풀어 다시 저장할 수 있게 합니다. 입력한 내용은 그대로 남습니다.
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
        // 키보드가 열린 채로도 칩·버튼을 한 번에 누를 수 있습니다.
        keyboardShouldPersistTaps="handled"
        // 스크롤을 끌면 키보드가 닫힙니다.
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ padding: 20, gap: 24 }}
      >
        {/* 위치 요약 상자입니다. 이 폼에서는 바꿀 수 없고 확인만 합니다. */}
        <XStack gap={10} backgroundColor="brandSoft" padding={14} borderRadius={6}>
          <AppIcon icon={MapPin} size={20} color="brandText" strokeWidth={1.75} />
          <YStack flex={1}>
            {/* 주소가 없는 지점(직접 찍은 곳)도 있어 빈 값이면 안내 문구를 보입니다. */}
            <AppText>{address || '주소 정보 없음'}</AppText>
            <AppText size="caption" tone="muted">
              위도·경도 {formatCoordinate(latitude, longitude)}
            </AppText>
          </YStack>
        </XStack>
        <Controller
          control={control}
          // 분류(실존·환상)는 칩 중 하나를 고르는 단일 선택입니다.
          name="kind"
          render={({ field }) => (
            <YStack gap={8}>
              <AppText size="caption" tone="muted" bold>
                분류 (필수)
              </AppText>
              {/* 칩 둘이 하나의 선택 그룹이라는 뜻으로 radiogroup 역할을 줍니다. */}
              <XStack gap={8} accessibilityRole="radiogroup">
                {/* 분류 후보는 PLACE_KINDS 목록에서 그립니다. */}
                {PLACE_KINDS.map((kind) => (
                  <Chip
                    key={kind}
                    testID={`kind-${kind}`}
                    label={KIND_META[kind].label}
                    // 고른 분류 칩만 선택됨으로 표시됩니다.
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
          // 장소 이름은 필수 입력입니다.
          name="name"
          render={({ field, fieldState }) => (
            <Field
              testID="place-name"
              label="장소 이름"
              required
              placeholder="예: 이름 모를 고분군"
              // 입력 단계에서 글자 수 상한을 넘지 못하게 막습니다.
              maxLength={LIMITS.title}
              value={field.value}
              // 입력할 때마다 폼 값을 갱신합니다.
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              // 검사 오류 문구가 칸 아래에 보입니다.
              error={fieldState.error?.message}
            />
          )}
        />
        <Controller
          control={control}
          // 태그는 칩으로 여러 개를 넣는 칸입니다.
          name="tags"
          render={({ field, fieldState }) => (
            <TagInput
              label="태그"
              placeholder="예: 신전, 잉카"
              value={field.value}
              // 태그 배열 전체를 한 번에 폼 값으로 넘깁니다.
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
              // 여러 줄을 입력할 수 있는 메모 칸입니다.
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
      {/* 화면 아래에 고정된 저장 버튼입니다. 저장 요청 중에는 loading으로 표시합니다. */}
      <StickyBottomCta
        testID="place-save"
        label="저장하기"
        // 저장 요청이 진행되는 동안 버튼을 잠그고 진행 표시를 보입니다.
        loading={save.isPending}
        // 누르면 Zod 검사를 거친 뒤 저장합니다.
        onPress={submit}
      />
    </View>
  );
};
