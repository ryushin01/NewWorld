// 여행 체크리스트 화면. 목록을 여러 개 두고(여행마다), 분류별로 항목을 묶어 보여 줍니다.

import * as Crypto from 'expo-crypto';
import * as Haptics from 'expo-haptics';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, ScrollView } from 'react-native';
import { toast } from 'sonner-native';
import { View, XStack, YStack } from 'tamagui';
import {
  buildDefaultItems,
  buildFantasyItems,
  CHECKLIST_CATEGORIES,
  ChecklistRow,
  copyList,
  DEFAULT_LIST_NAME,
  groupChecklist,
  LIST_NAME_LIMIT,
  listNames,
  nextPosition,
  useChecklist,
  useRemoveChecklist,
  useUpsertChecklist,
} from '@/entities/checklist';
import type { ChecklistItem } from '@/shared/api';
import { LIMITS } from '@/shared/config';
import { toErrorMessage, withParticle } from '@/shared/lib';
import {
  AppText,
  Button,
  Chip,
  Divider,
  Field,
  Header,
  HeaderTextButton,
  LoadingView,
  QueryErrorView,
  pullToRefresh,
  RefreshButton,
  useRefresh,
} from '@/shared/ui';

/** 새 항목·목록 복사본에 붙일 고유 id(UUID)를 만듭니다. */
const newId = () => Crypto.randomUUID();

export const ChecklistPage = () => {
  // 서버·기기에 저장된 체크리스트 항목 전체입니다(모든 목록 포함).
  const checklist = useChecklist();
  // 당김과 제목 줄의 새로 고침 버튼이 같은 동작을 씁니다.
  const refresh = useRefresh(checklist);
  // 항목 추가·체크 변경·목록 복사에 함께 쓰는 저장 요청입니다.
  const upsert = useUpsertChecklist();
  // 항목·목록 삭제 요청입니다.
  const remove = useRemoveChecklist();
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<string>(CHECKLIST_CATEGORIES[0]);

  // 여정 화면에서 ?list=이름으로 열면 그 목록을 먼저 보여 줍니다.
  const params = useLocalSearchParams<{ list?: string }>();
  const [selected, setSelected] = useState<string | null>(params.list ?? null);
  // null이면 새 목록 입력 칸을 닫은 상태, 글자면 여는 중입니다.
  const [newListName, setNewListName] = useState<string | null>(null);

  const allItems = checklist.data ?? [];
  const lists = listNames(allItems);
  // 고른 목록이 없어졌으면 첫 목록으로, 목록이 하나도 없으면 기본 이름으로 둡니다.
  const listName =
    selected && lists.includes(selected) ? selected : (lists[0] ?? DEFAULT_LIST_NAME);
  // 지금 보는 목록의 항목만 남깁니다.
  const items = allItems.filter((item) => item.listName === listName);
  // 체크한 항목 수는 진행 문구와 "모두 해제" 버튼 표시에 씁니다.
  const checkedItems = items.filter((item) => item.checked);
  // 저장 실패는 화면을 바꾸지 않고 토스트로만 알립니다.
  const onError = (error: unknown) => toast.error(toErrorMessage(error, '저장하지 못했습니다.'));

  const add = () => {
    const trimmed = title.trim();
    // 빈 칸이면 아무것도 추가하지 않습니다.
    if (!trimmed) return;
    // 같은 목록 안에서 이름과 분류가 같으면 중복으로 봅니다.
    if (items.some((item) => item.title === trimmed && item.category === category)) {
      toast.warning('이미 목록에 있습니다.');
      return;
    }
    upsert.mutate(
      [
        {
          id: newId(),
          title: trimmed,
          category,
          checked: false,
          // 맨 뒤에 붙도록 다음 순서 번호를 받습니다.
          position: nextPosition(allItems),
          listName,
        },
      ],
      { onError },
    );
    // 추가한 뒤 입력 칸을 비웁니다.
    setTitle('');
  };

  const toggle = (item: ChecklistItem) => {
    // 체크를 바꿀 때 가볍게 진동으로 알립니다.
    Haptics.selectionAsync();
    // 체크 값만 뒤집은 항목을 같은 id로 저장(갱신)합니다.
    upsert.mutate([{ ...item, checked: !item.checked }], { onError });
  };

  const createList = () => {
    const name = newListName?.trim();
    if (!name) return;
    // 같은 이름의 목록이 이미 있으면 만들지 않습니다.
    if (lists.includes(name)) {
      toast.warning('같은 이름의 목록이 있습니다.');
      return;
    }
    // 지금 보는 목록을 복사해 시작합니다. 항목이 없으면 기본 준비물로 채웁니다.
    upsert.mutate(
      items.length > 0 ? copyList(items, name, newId) : buildDefaultItems(newId, name),
      {
        onError,
      },
    );
    setSelected(name);
    // 새 목록 입력 칸을 닫습니다.
    setNewListName(null);
  };

  const confirmDeleteList = () => {
    // 목록의 모든 항목이 지워지므로 한 번 확인받습니다.
    Alert.alert('목록 삭제', `${listName} 목록의 항목 ${items.length}개를 모두 지웁니다.`, [
      { text: '취소', style: 'cancel' },
      {
        text: '삭제',
        style: 'destructive',
        onPress: () => {
          remove.mutate(
            items.map((item) => item.id),
            { onError },
          );
          // 지운 목록은 없어졌으므로 선택을 풀어 첫 목록으로 돌아갑니다.
          setSelected(null);
        },
      },
    ]);
  };

  const confirmReset = () => {
    Alert.alert(
      '체크 모두 해제',
      '다음 여행을 위해 체크를 모두 지웁니다. 항목은 그대로 남습니다.',
      [
        { text: '취소', style: 'cancel' },
        {
          text: '해제',
          onPress: () =>
            upsert.mutate(
              // 체크한 항목만 체크를 풀어 저장합니다. 항목 자체는 지우지 않습니다.
              checkedItems.map((item) => ({ ...item, checked: false })),
              { onError },
            ),
        },
      ],
    );
  };

  const confirmRemove = (item: ChecklistItem) => {
    Alert.alert('항목 삭제', `${withParticle(item.title, '을/를')} 목록에서 지웁니다.`, [
      { text: '취소', style: 'cancel' },
      {
        text: '삭제',
        style: 'destructive',
        onPress: () => remove.mutate([item.id], { onError }),
      },
    ]);
  };

  return (
    <View flex={1} backgroundColor="surface">
      <Header
        title="여행 체크리스트"
        // 체크한 항목이 있을 때만 '모두 해제' 버튼을 보여 줍니다.
        right={
          <XStack alignItems="center">
            {checkedItems.length > 0 ? (
              <HeaderTextButton label="모두 해제" onPress={confirmReset} />
            ) : null}
            <RefreshButton {...refresh} />
          </XStack>
        }
      />
      {/* 불러오는 중, 처음부터 실패, 정상 세 경우로 나눕니다. 캐시가 있으면 새로고침 실패여도 목록을 보여 줍니다. */}
      {checklist.isPending ? (
        <LoadingView />
      ) : checklist.isError && !checklist.data ? (
        <QueryErrorView error={checklist.error} onRetry={() => checklist.refetch()} />
      ) : (
        <ScrollView
          // 키보드가 열려 있어도 버튼을 한 번만 눌러 바로 동작하게 합니다.
          keyboardShouldPersistTaps="handled"
          // 목록을 끌면 키보드가 내려갑니다.
          keyboardDismissMode="on-drag"
          contentContainerStyle={{ paddingBottom: 40 }}
          // 아래로 당기면 새로 받습니다.
          refreshControl={pullToRefresh(refresh)}
        >
          <YStack padding={20} gap={12}>
            {/* 목록이 하나라도 있으면 목록 고르기 줄을 보여 줍니다. */}
            {lists.length > 0 ? (
              <YStack gap={8}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  <XStack
                    gap={8}
                    // 칩 하나만 고르는 묶음이라 라디오 그룹으로 알립니다.
                    accessibilityRole="radiogroup"
                    accessibilityLabel="체크리스트 목록"
                  >
                    {lists.map((name) => (
                      <Chip
                        key={name}
                        testID={`checklist-list-${name}`}
                        label={name}
                        selected={name === listName}
                        onPress={() => setSelected(name)}
                      />
                    ))}
                  </XStack>
                </ScrollView>
                {/* null이면 복사·삭제 버튼을, 글자가 있으면 새 목록 이름 입력 칸을 보여 줍니다. */}
                {newListName === null ? (
                  <XStack gap={8}>
                    <View flex={1}>
                      <Button
                        testID="checklist-new-list"
                        variant="outline"
                        label="이 목록 복사해 새 목록"
                        onPress={() => setNewListName('')}
                      />
                    </View>
                    {/* 목록이 하나뿐이면 지울 수 없으므로 삭제 버튼을 숨깁니다. */}
                    {lists.length > 1 ? (
                      <Button
                        testID="checklist-delete-list"
                        variant="danger"
                        label="목록 삭제"
                        onPress={confirmDeleteList}
                      />
                    ) : null}
                  </XStack>
                ) : (
                  <YStack gap={8}>
                    <Field
                      testID="checklist-new-list-name"
                      label="새 목록 이름"
                      placeholder="예: 페루 5월"
                      value={newListName}
                      onChangeText={setNewListName}
                      // 키보드의 완료 키로 바로 목록을 만듭니다.
                      onSubmitEditing={createList}
                      // submit은 완료 키를 눌러도 입력 칸이 포커스를 잃지 않게 합니다.
                      submitBehavior="submit"
                      returnKeyType="done"
                      // 여정 화면이 여정 이름으로 목록을 만들 때와 같은 길이 상한입니다.
                      maxLength={LIST_NAME_LIMIT}
                      // 입력 칸이 열리면 바로 초점을 줍니다(네이티브에서만).
                      autoFocusNative
                    />
                    <XStack gap={8}>
                      <View flex={1}>
                        <Button
                          variant="outline"
                          label="취소"
                          onPress={() => setNewListName(null)}
                        />
                      </View>
                      <View flex={1}>
                        <Button
                          testID="checklist-new-list-save"
                          label="만들기"
                          onPress={createList}
                        />
                      </View>
                    </XStack>
                  </YStack>
                )}
              </YStack>
            ) : null}
            <AppText
              testID="checklist-progress"
              size="title"
              accessibilityRole="header"
              // 챙긴 개수가 바뀌면 스크린리더가 이어서 읽어 줍니다.
              accessibilityLiveRegion="polite"
            >
              {items.length === 0
                ? '챙길 것을 적어 두세요'
                : `${items.length}개 중 ${checkedItems.length}개 챙김`}
            </AppText>
            <Field
              testID="checklist-input"
              label="항목 추가"
              placeholder="예: 고산병약"
              value={title}
              onChangeText={setTitle}
              // 키보드의 완료 키로 바로 항목을 추가합니다.
              onSubmitEditing={add}
              // 포커스를 잃지 않아 항목을 이어서 적을 수 있습니다.
              submitBehavior="submit"
              returnKeyType="done"
              maxLength={LIMITS.title}
            />
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <XStack gap={8} accessibilityRole="radiogroup" accessibilityLabel="항목 분류">
                {CHECKLIST_CATEGORIES.map((item) => (
                  <Chip
                    key={item}
                    testID={`checklist-category-${item}`}
                    label={item}
                    selected={category === item}
                    onPress={() => setCategory(item)}
                  />
                ))}
              </XStack>
            </ScrollView>
            <Button testID="checklist-add" variant="outline" label="추가" onPress={add} />
            {/* 항목이 하나도 없을 때만 기본 목록으로 시작하는 버튼을 보여 줍니다. */}
            {items.length === 0 ? (
              <>
                <Button
                  testID="checklist-defaults"
                  label="유적 여행 기본 목록으로 시작"
                  onPress={() => upsert.mutate(buildDefaultItems(newId, listName), { onError })}
                />
                <Button
                  testID="checklist-fantasy-defaults"
                  variant="outline"
                  label="환상 여행 목록으로 시작"
                  onPress={() => upsert.mutate(buildFantasyItems(newId, listName), { onError })}
                />
              </>
            ) : null}
          </YStack>
          {/* 분류별로 제목과 항목 줄을 묶어 그립니다. */}
          {groupChecklist(items).map((section) => (
            <YStack key={section.category}>
              {/* 분류 사이를 두꺼운 띠로 구분합니다. */}
              <View height={8} backgroundColor="surfaceMuted" />
              <AppText
                size="row"
                tone="ink"
                bold
                paddingHorizontal={20}
                paddingTop={16}
                paddingBottom={4}
                accessibilityRole="header"
              >
                {section.category} ({section.items.filter((item) => item.checked).length}/
                {section.items.length})
              </AppText>
              {section.items.map((item, index) => (
                <YStack key={item.id}>
                  {index > 0 ? <Divider inset={20} /> : null}
                  <ChecklistRow
                    item={item}
                    onToggle={() => toggle(item)}
                    onRemove={() => confirmRemove(item)}
                  />
                </YStack>
              ))}
            </YStack>
          ))}
        </ScrollView>
      )}
    </View>
  );
};
