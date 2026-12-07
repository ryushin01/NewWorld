// 서버에 올리지 못한 변경(오프라인 대기열)을 보여 주고 다시 시도하거나 버리는 화면입니다.

import { useState } from 'react';
import { Alert, ScrollView } from 'react-native';
import { View, XStack, YStack } from 'tamagui';
import { sync, useSyncState, type OutboxOp } from '@/shared/api';
import { AppText, Button, Divider, Header, MessageView } from '@/shared/ui';

/** 대기열 변경 한 건입니다. 서버가 거절한 것에는 다시 시도·버리기 버튼이 붙습니다. */
const Row = ({ op }: { op: OutboxOp }) => {
  // 서버가 거절한 변경입니다. 대기 중인 것과 문구·버튼이 다릅니다.
  const failed = op.status === 'failed';
  const confirmDiscard = () => {
    Alert.alert('변경 버리기', `${op.label}\n이 변경은 서버에 올라가지 않고 사라집니다.`, [
      { text: '취소', style: 'cancel' },
      { text: '버리기', style: 'destructive', onPress: () => sync.discard(op.id) },
    ]);
  };
  return (
    <YStack padding={20} gap={10}>
      <YStack gap={2} accessible accessibilityLabel={`${op.label}, ${failed ? '실패' : '대기 중'}`}>
        <AppText numberOfLines={2}>{op.label}</AppText>
        <AppText size="caption" tone={failed ? 'danger' : 'muted'}>
          {failed ? '서버가 저장을 거절했습니다.' : '연결되면 자동으로 올립니다.'}
        </AppText>
      </YStack>
      {/* 서버가 거절한 변경만 다시 시도·버리기를 고를 수 있습니다. 대기 중인 것은 연결되면 저절로 올라갑니다. */}
      {failed ? (
        <XStack gap={8}>
          <View flex={1}>
            {/* onPress 안의 void는 Promise를 일부러 기다리지 않는다는 표시입니다. */}
            <Button variant="outline" label="다시 시도" onPress={() => void sync.retry(op.id)} />
          </View>
          <View flex={1}>
            <Button variant="danger" label="버리기" onPress={confirmDiscard} />
          </View>
        </XStack>
      ) : null}
    </YStack>
  );
};

export const SyncPage = () => {
  // online은 연결 상태, ops는 아직 못 올린 변경 대기열입니다.
  const { online, ops } = useSyncState();
  const [flushing, setFlushing] = useState(false);
  const flushNow = async () => {
    setFlushing(true);
    // 연결 상태와 상관없이(force) 지금 바로 올려 보고, 끝나면 버튼의 돌림표를 끕니다.
    // 연결 상태와 상관없이(force) 지금 바로 올려 보고, 끝나면 버튼의 돌림표를 끕니다.
    await sync.flush({ force: true }).finally(() => setFlushing(false));
  };
  return (
    <View flex={1} backgroundColor="surface">
      <Header title="동기화" />
      <YStack paddingHorizontal={20} paddingBottom={12} gap={12}>
        {/* 상태 문구가 바뀌면 스크린리더가 이어서 읽어 줍니다. (accessibilityLiveRegion) */}
        <AppText testID="sync-status" accessibilityLiveRegion="polite">
          {!online
            ? '오프라인입니다. 저장한 내용은 기기에 보관됩니다.'
            : ops.length === 0
              ? '모든 변경을 서버에 올렸습니다.'
              : `올리지 못한 변경이 ${ops.length}건 있습니다.`}
        </AppText>
        {/* 대기 중인 변경이 있을 때만 "지금 동기화" 버튼을 보여 줍니다. */}
        {ops.some((op) => op.status === 'pending') ? (
          <Button testID="sync-now" label="지금 동기화" loading={flushing} onPress={flushNow} />
        ) : null}
      </YStack>
      <Divider />
      {/* 대기열이 비면 안내를, 있으면 한 건씩 줄로 보여 줍니다. */}
      {ops.length === 0 ? (
        <MessageView message="대기 중인 변경이 없습니다." />
      ) : (
        <ScrollView>
          {ops.map((op, index) => (
            <YStack key={op.id}>
              {index > 0 ? <Divider /> : null}
              <Row op={op} />
            </YStack>
          ))}
        </ScrollView>
      )}
    </View>
  );
};
