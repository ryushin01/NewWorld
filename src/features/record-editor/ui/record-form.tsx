// 여행 기록 쓰기·고치기 폼입니다. 실존 유적은 날씨·교통·비용, 환상 세계는 들어간 길·만난 존재 같은 다른 칸을 보여 줍니다.

import { zodResolver } from '@hookform/resolvers/zod';
import * as Haptics from 'expo-haptics';
import { useMemo, useState, type ReactNode } from 'react';
import { Controller, useForm, type Control, type FieldPath } from 'react-hook-form';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { toast } from 'sonner-native';
import { View, XStack, YStack } from 'tamagui';
import { useRecords, useSaveRecord } from '@/entities/record';
import {
  fetchConditions,
  savedMessage,
  type LocalPhoto,
  type Photo,
  type PlaceKind,
  type TripRecord,
} from '@/shared/api';
import { LIMITS } from '@/shared/config';
import {
  CURRENCIES,
  CURRENCY_LABELS,
  fieldErrorMessage,
  openLink,
  toErrorMessage,
  useUnsavedGuard,
  useSubmitLock,
} from '@/shared/lib';
import { AppText, StickyBottomCta, Button, Chip, Field, TagInput, Touchable } from '@/shared/ui';
import {
  RECORD_TEXT_LIMITS,
  recordFormSchema,
  toFormValues,
  toRecordInput,
  type RecordFormValues,
} from '../model/schema';
import { collectMembers } from '../model/history';
import { DateField } from './date-field';
import { PhotoPicker } from './photo-picker';
import { RatingField } from './rating-field';

/** 글자 칸의 이름만 남긴 타입. FieldPath는 폼의 모든 칸 이름이고, Exclude로 글자가 아닌 칸을 뺍니다. */
type TextName = Exclude<
  FieldPath<RecordFormValues>,
  'members' | 'rating' | 'visitedAt' | 'currency' | `members.${number}`
>;

type TextFieldProps = {
  control: Control<RecordFormValues>;
  name: TextName;
  label: string;
  placeholder?: string;
  multiline?: boolean;
  numeric?: boolean;
};

/** 글자 칸 하나. 이름(name)만 넘기면 검사·오류·글자 수 상한이 폼과 이어집니다. */
const TextField = ({ control, name, label, placeholder, multiline, numeric }: TextFieldProps) => (
  <Controller
    control={control}
    name={name}
    // render 안의 field·fieldState가 폼 상태와 입력 칸을 이어 줍니다. numeric이면 소수점 키패드를 띄웁니다.
    render={({ field, fieldState }) => (
      <Field
        testID={`record-${name}`}
        label={label}
        placeholder={placeholder}
        multiline={multiline}
        // 숫자 칸이면 소수점 키패드를 엽니다.
        keyboardType={numeric ? 'decimal-pad' : 'default'}
        // 칸마다 정해진 글자 수 상한을 입력 단계에서 걸어 줍니다.
        maxLength={RECORD_TEXT_LIMITS[name]}
        value={field.value}
        // 입력할 때마다 폼 값을 갱신합니다.
        onChangeText={field.onChange}
        // 칸을 벗어나면 폼이 "만져짐"으로 기록해, 그 뒤부터 오류를 보여 줄 수 있습니다.
        onBlur={field.onBlur}
        error={fieldState.error?.message}
      />
    )}
  />
);

/** 제목이 있는 칸 묶음입니다. */
const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <YStack gap={16}>
    <AppText size="title" accessibilityRole="header">
      {title}
    </AppText>
    {children}
  </YStack>
);

type RecordFormProps = {
  // 이미 저장된 장소. 없으면 저장하는 순간 resolvePlaceId로 만듭니다.
  placeId?: string;
  resolvePlaceId?: () => Promise<string>;
  kind: PlaceKind;
  record?: TripRecord;
  // 날씨를 불러올 장소 좌표
  coordinate?: { latitude: number; longitude: number };
  onSaved: (record: TripRecord) => void;
};

/** placeId가 없으면 저장할 때 resolvePlaceId로 장소를 먼저 만듭니다. kind에 따라 보이는 칸이 달라집니다. */
export const RecordForm = ({
  placeId,
  resolvePlaceId,
  kind,
  record,
  coordinate,
  onSaved,
}: RecordFormProps) => {
  const save = useSaveRecord(record?.id);
  // 동행 추천을 만들려고 지난 기록을 읽습니다.
  const history = useRecords();
  // 날씨를 불러오는 동안 버튼에 진행 표시를 보이고 다시 누르지 못하게 합니다.
  const [loadingConditions, setLoadingConditions] = useState(false);
  // 사진은 폼 값이 아니라 따로 상태로 둡니다(파일이라 Zod 검사와 상관없음).
  const [kept, setKept] = useState<Photo[]>(record?.photos ?? []);
  const [added, setAdded] = useState<LocalPhoto[]>([]);
  const {
    control,
    handleSubmit,
    // getValues는 다시 그리지 않고 지금 값을 읽고, setValue는 값을 바꿉니다.
    getValues,
    setValue,
    // 처음 값에서 바뀐 칸이 있는지입니다. 나가기 전 확인 창에 씁니다.
    formState: { isDirty },
  } = useForm<RecordFormValues>({
    // Zod 스키마로 검사합니다. 오류 문구는 각 칸의 fieldState.error로 들어옵니다.
    resolver: zodResolver(recordFormSchema),
    // 고치기면 저장된 값을, 새 기록이면 빈 값과 지금 시각을 시작값으로 씁니다.
    defaultValues: toFormValues(record),
  });
  // 사진만 바뀐 경우에도 "저장하지 않은 변경"으로 봅니다(폼의 isDirty는 사진을 모릅니다).
  const photosChanged = added.length > 0 || kept.length !== (record?.photos.length ?? 0);
  const allowLeave = useUnsavedGuard(isDirty || photosChanged);

  // 지난 기록이 바뀌거나 분류가 바뀔 때만 추천 목록을 다시 셉니다(useMemo).
  const memberSuggestions = useMemo(
    () => collectMembers(history.data ?? [], kind),
    [history.data, kind],
  );
  // 사용자가 이미 적은 칸은 덮어쓰지 않습니다. [칸 이름, 값] 목록을 받아 타입 단언 없이 칸 이름을 확인합니다.
  const fillEmpty = (entries: [TextName, string][]) => {
    for (const [name, value] of entries) {
      if (value && !String(getValues(name) ?? '').trim()) {
        // shouldDirty로 "바뀐 폼"으로 표시해 나가기 전 확인 창이 뜨게 합니다.
        setValue(name, value, { shouldDirty: true });
      }
    }
  };

  // 그날 날씨를 Open-Meteo에서 불러와 빈 칸에만 채웁니다.
  const loadConditions = async () => {
    // 좌표가 없거나 이미 불러오는 중이면 아무것도 하지 않습니다.
    if (!coordinate || loadingConditions) return;
    // 날씨는 방문한 날을 기준으로 조회합니다.
    const visitedAt = getValues('visitedAt');
    const { latitude, longitude } = coordinate;
    setLoadingConditions(true);
    try {
      const conditions = await fetchConditions(latitude, longitude, visitedAt);
      // 응답이 비었으면 아래 catch에서 실패 안내를 보여 줍니다.
      if (!conditions) throw new Error('no data');
      // 날씨 글자와 기온(숫자는 글자로 바꿔 폼의 글자 칸에 맞춤)을 빈 칸에만 채웁니다.
      fillEmpty([
        ['weather', conditions.weather],
        ['temperature', conditions.temperature?.toString() ?? ''],
      ]);
      toast.success('날씨를 채웠습니다. 실제와 다르면 고쳐 주세요.');
    } catch {
      toast.warning('날씨를 불러오지 못했습니다. 연결 후 다시 시도해 주세요.');
      // 성공·실패와 관계없이 진행 표시를 끕니다.
    } finally {
      setLoadingConditions(false);
    }
  };

  // isPending은 다음 렌더에야 바뀌고 장소 생성도 먼저 끝나야 하므로 ref로 중복 저장을 막습니다.
  const lock = useSubmitLock();
  // 저장이 실패했을 때: 잠금을 풀어 다시 저장할 수 있게 하고 이유를 알립니다.
  const failed = (error: unknown) => {
    lock.release();
    toast.error(
      toErrorMessage(error, '기록을 저장하지 못했습니다. 입력한 내용은 그대로 있습니다.'),
    );
  };

  // handleSubmit이 Zod 검사를 통과한 값만 넘깁니다. 끝의 ()로 바로 실행합니다.
  const submit = () =>
    handleSubmit(async (values) => {
      if (!lock.take()) return;
      try {
        // 장소가 아직 없으면(카탈로그 여행지의 첫 기록) 이때 만듭니다.
        const resolved = placeId ?? (await resolvePlaceId?.());
        // 장소를 만들지 못하면 기록을 저장할 수 없으므로 아래 catch가 알립니다.
        if (!resolved) throw new Error('여행지를 찾을 수 없습니다.');
        // mutate의 둘째 인자 콜백은 이번 저장에만 적용됩니다.
        save.mutate(
          // 폼 값을 저장용 입력으로 바꾸고, 사진은 유지할 것(kept)과 새로 올릴 것(newPhotos)으로 나눠 넘깁니다.
          { record: toRecordInput(resolved, kind, values), keptPhotos: kept, newPhotos: added },
          {
            onSuccess: (saved) => {
              // 저장 성공을 진동으로도 알립니다.
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
              toast.success(savedMessage('기록'));
              // 저장한 뒤 나가는 것이므로 "저장하지 않은 변경" 확인 창이 뜨지 않게 풉니다.
              allowLeave();
              onSaved(saved);
            },
            onError: failed,
          },
        );
        // 장소 만들기 같은 저장 전 단계의 실패도 같은 안내로 처리합니다.
      } catch (error) {
        failed(error);
      }
    })();

  return (
    <View flex={1}>
      {/* 키보드가 열려도 입력 중인 칸이 가려지지 않게 스크롤합니다. bottomOffset은 아래 고정 버튼 높이만큼입니다. */}
      <KeyboardAwareScrollView
        bottomOffset={96}
        // 키보드가 열린 채로도 칩·버튼을 한 번에 누를 수 있습니다.
        keyboardShouldPersistTaps="handled"
        // 스크롤을 끌면 키보드가 닫힙니다.
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ padding: 20, gap: 32 }}
      >
        {/* 분류와 상관없이 모두 쓰는 칸(날짜·제목·사진)입니다. */}
        <Section title="기본 정보">
          <Controller
            control={control}
            // 방문 날짜·시간은 별도 선택 칸(DateField)입니다.
            name="visitedAt"
            render={({ field }) => <DateField value={field.value} onChange={field.onChange} />}
          />
          <TextField
            control={control}
            // 제목은 선택 입력입니다(글자 수 상한만 있음).
            name="title"
            label="제목"
            // 분류에 맞는 예시 문구를 보여 줍니다.
            placeholder={kind === 'real' ? '예: 새벽의 태양의 문' : '예: 복사꽃 숲을 따라서'}
          />
          {/* 사진은 폼 값이 아니라 kept(저장된 것)와 added(이번에 더한 것)로 따로 관리합니다. */}
          <PhotoPicker kept={kept} added={added} onChangeKept={setKept} onChangeAdded={setAdded} />
        </Section>
        {/* 인원과 동행입니다. 동행은 지난 기록에서 추천합니다. */}
        <Section title="함께한 사람">
          <TextField
            control={control}
            // 인원은 숫자만 받는 칸입니다.
            name="partySize"
            label="인원 (명)"
            numeric
            placeholder="예: 2"
          />
          <Controller
            control={control}
            // 동행은 칩으로 여러 명을 넣고, 지난 기록에서 추천합니다.
            name="members"
            render={({ field, fieldState }) => (
              <TagInput
                testID="record-member"
                label="동행"
                placeholder="이름 입력"
                value={field.value}
                onChange={field.onChange}
                // 지난 기록에서 자주 함께한 사람부터 추천합니다.
                suggestions={memberSuggestions}
                maxItems={LIMITS.members}
                maxLength={LIMITS.tagLength}
                error={fieldErrorMessage(fieldState.error)}
              />
            )}
          />
        </Section>
        {/* 별점으로 여행의 감동을 남깁니다. */}
        <Section title="감동">
          <Controller
            control={control}
            // 별점은 1~5점 중 하나이고 다시 누르면 지웁니다.
            name="rating"
            render={({ field }) => <RatingField value={field.value} onChange={field.onChange} />}
          />
        </Section>
        {/* 실존 유적과 환상 세계는 쓰는 칸이 다릅니다. */}
        {kind === 'real' ? (
          <>
            <Section title="인상 깊은 곳">
              <TextField
                control={control}
                // 실존 장소에서 가장 인상 깊었던 곳을 적습니다.
                name="highlights"
                label="내용"
                multiline
                placeholder="가장 오래 머문 곳, 잊지 못할 장면"
              />
            </Section>
            <Section title="여행 정보">
              {/* 장소 좌표가 있을 때만 "그날 날씨 불러오기"를 보여 줍니다. */}
              {coordinate ? (
                <YStack gap={8}>
                  <Button
                    testID="record-load-conditions"
                    variant="outline"
                    label="그날 날씨 불러오기"
                    loading={loadingConditions}
                    // 방문 날짜와 장소 좌표로 그날의 날씨를 조회합니다.
                    onPress={loadConditions}
                  />
                  <Touchable
                    onPress={() =>
                      // 열었으면 true라 `||` 오른쪽(오류 토스트)은 실행되지 않습니다.
                      openLink('https://open-meteo.com/').then(
                        (opened) => opened || toast.error('링크를 열지 못했습니다.'),
                      )
                    }
                    // 바깥 웹사이트를 여는 링크로 읽힙니다.
                    accessibilityRole="link"
                    accessibilityLabel="날씨 정보 제공, Open-Meteo 웹사이트 열기"
                    justifyContent="center"
                  >
                    {/* 위치 정보가 바깥으로 나간다는 것을 버튼 옆에 알립니다(개인정보 안내). */}
                    <AppText size="caption" tone="muted">
                      날씨 정보 Open-Meteo. 이 버튼을 누르면 장소 좌표가 Open-Meteo로 전송됩니다.
                    </AppText>
                  </Touchable>
                </YStack>
              ) : null}
              {/* 날씨는 직접 쓰거나 위 버튼으로 자동 채웁니다. */}
              <TextField control={control} name="weather" label="날씨" placeholder="예: 맑음" />
              <TextField
                control={control}
                // 기온·비용은 숫자지만 폼에서는 글자로 받아 저장할 때 숫자로 바꿉니다.
                name="temperature"
                label="기온 (℃)"
                numeric
                placeholder="예: 24"
              />
              <TextField
                control={control}
                // 교통수단을 자유롭게 적습니다.
                name="transport"
                label="교통"
                placeholder="예: 쿠스코에서 기차와 셔틀버스"
              />
              {/* 묵은 숙소를 적습니다. */}
              <TextField control={control} name="lodging" label="숙소" placeholder="묵은 곳" />
              <TextField
                control={control}
                // 비용은 숫자만 받으며, 단위는 아래 통화 칩으로 정합니다.
                name="cost"
                label="비용"
                numeric
                placeholder="예: 450000"
              />
              <Controller
                control={control}
                // 통화는 칩 중 하나를 고르는 단일 선택입니다.
                name="currency"
                render={({ field }) => (
                  <YStack gap={8}>
                    <AppText size="caption" tone="muted" bold>
                      통화
                    </AppText>
                    <XStack gap={8} flexWrap="wrap" accessibilityRole="radiogroup">
                      {CURRENCIES.map((code) => (
                        <Chip
                          key={code}
                          testID={`currency-${code}`}
                          label={`${CURRENCY_LABELS[code]} ${code}`}
                          // 고른 통화 칩만 선택됨으로 표시됩니다.
                          selected={field.value === code}
                          onPress={() => field.onChange(code)}
                        />
                      ))}
                    </XStack>
                  </YStack>
                )}
              />
            </Section>
          </>
        ) : (
          <Section title="상상 여행">
            <TextField
              control={control}
              // 환상 세계에 "어떻게 들어갔는지"를 적습니다.
              name="gateway"
              label="들어간 길"
              multiline
              placeholder="어떤 책, 영화, 꿈으로 갔나요?"
            />
            <TextField
              control={control}
              // 환상 세계에서 만난 존재를 적습니다.
              name="encounters"
              label="만난 존재"
              multiline
              placeholder="그곳에서 만난 이들"
            />
            <TextField
              control={control}
              // 환상 세계에서 가져온 것(기억·깨달음)을 적습니다.
              name="souvenir"
              label="가져온 것"
              multiline
              placeholder="기억에 남은 말, 풍경, 깨달음"
            />
          </Section>
        )}
        {/* 모든 분류가 쓰는 자유 메모입니다. */}
        <Section title="메모">
          <TextField
            control={control}
            // 분류와 상관없이 쓰는 자유 메모입니다.
            name="memo"
            label="메모"
            multiline
            placeholder="기억해 둘 내용"
          />
        </Section>
      </KeyboardAwareScrollView>
      {/* 화면 아래에 고정된 저장 버튼입니다. 저장 요청 중에는 loading으로 표시합니다. */}
      <StickyBottomCta
        testID="record-save"
        label="저장하기"
        // 저장 요청이 진행되는 동안 버튼을 잠그고 진행 표시를 보입니다.
        loading={save.isPending}
        // 누르면 Zod 검사를 거친 뒤 저장합니다.
        onPress={submit}
      />
    </View>
  );
};
