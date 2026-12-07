// 여정(여러 여행지를 잇는 계획) 만들기·고치기 폼입니다.

import { zodResolver } from '@hookform/resolvers/zod';
import * as Crypto from 'expo-crypto';
import { useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { toast } from 'sonner-native';
import { View, XStack, YStack } from 'tamagui';
import { findDestination, searchDestinations } from '@/entities/destination';
import { KindIcon, usePlaces } from '@/entities/place';
import { useSaveTrip } from '@/entities/trip';
import { savedMessage, type Trip } from '@/shared/api';
import { LIMITS } from '@/shared/config';
import { toErrorMessage, useUnsavedGuard, useSubmitLock } from '@/shared/lib';
import {
  AppIcon,
  AppText,
  Field,
  ListRow,
  StickyBottomCta,
  Touchable,
  ArrowDown,
  ArrowUp,
  X,
} from '@/shared/ui';
import { moveStop, tripSchema, type TripFormValues } from '../model/schema';
import { TripDateField } from './trip-date-field';

type TripFormProps = {
  trip?: Trip;
  initialTitle?: string;
  initialStops?: string[];
  onSaved: (trip: Trip) => void;
};

/** 아이콘만 있는 작은 버튼. 이름은 label로 화면 낭독기에 알립니다. */
const IconButton = ({
  label,
  icon,
  onPress,
}: {
  label: string;
  // 아이콘 컴포넌트의 타입을 아이콘 하나(X)의 타입으로 대신 적습니다(모두 같은 모양).
  icon: typeof X;
  onPress: () => void;
}) => (
  <Touchable
    onPress={onPress}
    // 아이콘만 있는 버튼이라 이름을 따로 줍니다.
    accessibilityLabel={label}
    alignItems="center"
    justifyContent="center"
  >
    <AppIcon icon={icon} size={20} color="ink" strokeWidth={1.75} />
  </Touchable>
);

/** trip이 있으면 고치기, 없으면 새 여정 만들기입니다. 후보 여행지는 initialStops로 미리 채울 수 있습니다. */
export const TripForm = ({ trip, initialTitle, initialStops, onSaved }: TripFormProps) => {
  const save = useSaveTrip();
  // "가고 싶어요" 후보를 만들려고 저장한 장소 목록을 읽습니다.
  const places = usePlaces();
  // 저장 중 빠른 두 번 누름을 막는 잠금입니다.
  const lock = useSubmitLock();
  // 여행지 추가 검색어. 폼 값이 아니라 화면 상태라 useState에 둡니다.
  const [query, setQuery] = useState('');
  const {
    control,
    handleSubmit,
    formState: { isDirty },
  } = useForm<TripFormValues>({
    resolver: zodResolver(tripSchema),
    defaultValues: {
      // 고치기면 저장된 값, 새 여정이면 넘겨받은 초기값(코스로 만들기 등), 없으면 빈 값으로 시작합니다.
      title: trip?.title ?? initialTitle ?? '',
      // 날짜는 정하지 않을 수 있어 null이 "미정"입니다.
      startDate: trip?.startDate ?? null,
      endDate: trip?.endDate ?? null,
      // 들를 곳은 카탈로그 여행지 id의 배열이고, 배열 순서가 일정 순서입니다.
      stops: trip?.stops ?? initialStops ?? [],
      memo: trip?.memo ?? '',
    },
  });
  const allowLeave = useUnsavedGuard(isDirty);

  // 검색어가 없을 때 보여 줄 "가고 싶어요" 여행지들. 장소 목록이 바뀔 때만 다시 고릅니다.
  const wished = useMemo(
    () =>
      (places.data ?? []).flatMap((place) => {
        // "가고 싶어요"로 저장했고 카탈로그에 있는 장소만 여행지로 바꿉니다.
        const found = place.wishlisted && place.catalogId ? findDestination(place.catalogId) : null;
        return found ? [found] : [];
      }),
    [places.data],
  );

  // handleSubmit이 Zod 검사를 통과한 값만 넘깁니다. 끝의 ()로 바로 실행합니다.
  const submit = () =>
    handleSubmit((values) => {
      // 이미 저장 중이면 무시합니다.
      if (!lock.take()) return;
      // 저장 요청입니다. 아래 성공·실패 콜백은 이번 호출에만 적용됩니다.
      save.mutate(
        // 새 여정은 기기에서 id를 만들어, 오프라인에서도 바로 저장하고 나중에 같은 id로 올립니다.
        { ...values, id: trip?.id ?? Crypto.randomUUID() },
        {
          // 저장하면 안내 토스트를 보이고, 부른 쪽(onSaved)이 화면을 닫거나 이동합니다.
          onSuccess: (saved) => {
            toast.success(savedMessage('여정'));
            // 저장 뒤 나가므로 "저장하지 않은 변경" 확인 창이 뜨지 않게 풉니다.
            allowLeave();
            onSaved(saved);
          },
          // 실패하면 잠금을 풀어 다시 저장할 수 있게 합니다. 입력한 내용은 그대로 남습니다.
          onError: (error) => {
            lock.release();
            toast.error(toErrorMessage(error, '여정을 저장하지 못했습니다.'));
          },
        },
      );
    })();

  return (
    <View flex={1}>
      {/* 키보드가 열려도 입력 중인 칸이 가려지지 않게 스크롤합니다. */}
      <KeyboardAwareScrollView
        bottomOffset={96}
        // 키보드가 열린 채로도 버튼을 한 번에 누를 수 있습니다.
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        // 아래 고정 버튼에 마지막 칸이 가리지 않도록 아래 여백을 더 둡니다.
        contentContainerStyle={{ padding: 20, gap: 24, paddingBottom: 40 }}
      >
        <Controller
          control={control}
          // 이름은 필수이며 글자 수 상한은 LIMITS.title입니다(스키마와 같은 값).
          name="title"
          render={({ field, fieldState }) => (
            <Field
              testID="trip-title"
              label="여정 이름"
              // 필수 칸이라 레이블에 필수 표시를 보입니다.
              required
              placeholder="예: 페루 잉카 일주"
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
          // 출발일과 돌아오는 날은 날짜 선택 칸입니다.
          name="startDate"
          render={({ field }) => (
            <TripDateField
              testID="trip-start"
              label="출발일"
              value={field.value}
              // 고른 날짜(글자)나 지운 값(null)이 폼 값이 됩니다.
              onChange={field.onChange}
            />
          )}
        />
        <Controller
          control={control}
          // 돌아오는 날이 출발일보다 빠르면 스키마의 refine이 이 칸에 오류를 붙입니다.
          name="endDate"
          render={({ field, fieldState }) => (
            <TripDateField
              testID="trip-end"
              label="돌아오는 날"
              value={field.value}
              error={fieldState.error?.message}
              onChange={field.onChange}
            />
          )}
        />
        <Controller
          control={control}
          name="stops"
          // 들를 곳 목록은 화면이 복잡해 render 안에서 도우미 함수를 만들어 씁니다.
          render={({ field, fieldState }) => {
            // 순서를 유지하는 id 배열이라 바꿀 때마다 새 배열을 만들어 field.onChange로 넘깁니다.
            const stops = field.value;
            // 이미 있는 여행지는 다시 넣지 않고, 추가하면 검색어를 비워 후보 목록을 처음 상태로 되돌립니다.
            const add = (id: string) => {
              if (!stops.includes(id)) field.onChange([...stops, id]);
              setQuery('');
            };
            // 검색어가 있으면 검색 결과, 없으면 "가고 싶어요"를 최대 6개 후보로 보여 줍니다.
            const candidates = query.trim()
              ? searchDestinations(query).slice(0, 6)
              : wished.slice(0, 6);
            return (
              <YStack gap={10}>
                {/* 몇 곳을 넣었는지 보이고 낭독기는 제목으로 읽습니다. */}
                <AppText size="row" tone="ink" bold accessibilityRole="header">
                  여행지 {stops.length}곳
                </AppText>
                {/* 여행지를 하나도 넣지 않았거나 상한을 넘으면 스키마 오류가 여기에 보입니다. */}
                {fieldState.error ? (
                  <AppText size="caption" tone="danger" accessibilityLiveRegion="polite">
                    {fieldState.error.message}
                  </AppText>
                ) : null}
                {/* 한 줄에 순서 번호, 이름, 앞으로·뒤로·빼기 버튼이 있습니다. */}
                {stops.map((id, index) => {
                  const stop = findDestination(id);
                  // 카탈로그에서 빠진 여행지는 그리지 않습니다.
                  if (!stop) return null;
                  return (
                    <XStack key={id} alignItems="center" gap={4}>
                      {/* 일정 순서 번호입니다. */}
                      <AppText width={24} tone="muted">
                        {index + 1}
                      </AppText>
                      {/* 이름은 남는 너비를 차지하고 길면 한 줄로 줄입니다. */}
                      <AppText flex={1} numberOfLines={1}>
                        {stop.name}
                      </AppText>
                      <IconButton
                        label={`${stop.name} 앞으로`}
                        icon={ArrowUp}
                        // 한 칸 앞으로 옮깁니다(맨 앞이면 그대로).
                        onPress={() => field.onChange(moveStop(stops, index, -1))}
                      />
                      <IconButton
                        label={`${stop.name} 뒤로`}
                        icon={ArrowDown}
                        // 한 칸 뒤로 옮깁니다(맨 뒤면 그대로).
                        onPress={() => field.onChange(moveStop(stops, index, 1))}
                      />
                      <IconButton
                        label={`${stop.name} 빼기`}
                        icon={X}
                        // 이 여행지만 빼고 나머지로 목록을 다시 만듭니다.
                        onPress={() => field.onChange(stops.filter((item) => item !== id))}
                      />
                    </XStack>
                  );
                })}
                <Field
                  // 검색어(query)는 폼 값이 아니라 화면 상태입니다. 입력하면 아래 후보가 바뀝니다.
                  testID="trip-stop-search"
                  label="여행지 추가"
                  placeholder="이름이나 지역으로 찾기"
                  value={query}
                  // 입력한 검색어가 바뀌면 아래 후보도 바로 바뀝니다.
                  onChangeText={setQuery}
                  // 키보드의 완료 키가 "검색"으로 보입니다.
                  returnKeyType="search"
                />
                {/* 검색어가 없을 때 후보가 "가고 싶어요"에서 온 것임을 알립니다. */}
                {!query.trim() && candidates.length > 0 ? (
                  <AppText size="caption" tone="muted">
                    가고 싶어요에서 고르기
                  </AppText>
                ) : null}
                {candidates
                  // 이미 넣은 여행지는 후보에서 뺍니다.
                  .filter((item) => !stops.includes(item.id))
                  .map((item) => (
                    <ListRow
                      key={item.id}
                      testID={`trip-add-${item.id}`}
                      title={item.name}
                      subtitle={item.location}
                      // 실존·환상 분류를 아이콘으로 구분합니다.
                      icon={<KindIcon kind={item.realm} />}
                      // 누르면 목록 끝에 더합니다.
                      onPress={() => add(item.id)}
                    />
                  ))}
              </YStack>
            );
          }}
        />
        <Controller
          control={control}
          // 예산·예약 번호 같은 자유 메모입니다.
          name="memo"
          render={({ field, fieldState }) => (
            <Field
              testID="trip-memo"
              label="메모"
              multiline
              placeholder="예산, 예약 번호, 하고 싶은 일"
              // 메모 글자 수 상한입니다. 입력 단계에서 넘치지 못하게 막습니다.
              maxLength={LIMITS.longText}
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={fieldState.error?.message}
            />
          )}
        />
      </KeyboardAwareScrollView>
      {/* 화면 아래에 고정된 저장 버튼입니다. */}
      <StickyBottomCta
        testID="trip-save"
        label="저장하기"
        // 저장 요청이 진행되는 동안 버튼을 잠그고 진행 표시를 보입니다.
        loading={save.isPending}
        // 누르면 Zod 검사를 거친 뒤 저장합니다.
        onPress={submit}
      />
    </View>
  );
};
