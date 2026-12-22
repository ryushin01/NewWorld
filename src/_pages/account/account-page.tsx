// MY 탭. 프로필, 설정 줄, 도착 알림, 데이터 내보내기, 로그아웃·계정 삭제가 있습니다.

import { useMutation } from '@tanstack/react-query';
import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, ScrollView, Switch } from 'react-native';
import { toast } from 'sonner-native';
import { View, XStack, YStack } from 'tamagui';
import { useCheckins } from '@/entities/checkin';
import { ProfileAvatar, useProfile } from '@/entities/profile';
import { summarizeChecklist, useChecklist } from '@/entities/checklist';
import { useSessionStore } from '@/entities/session';
import { ArrivalAlertSwitch } from '@/features/arrival-alert';
import { useExportData } from '@/features/data-export';
import { backend, isDemoOffline, setDemoOffline, sync, useSyncState } from '@/shared/api';
import { LINKS } from '@/shared/config';
import { openLink, toErrorMessage, useSubmitLock } from '@/shared/lib';
import {
  AppIcon,
  AppText,
  Button,
  Divider,
  Header,
  Touchable,
  ChevronRight,
  webHidden,
  pullToRefresh,
  RefreshButton,
  useRefresh,
} from '@/shared/ui';

/** 브라우저로 열지 못하면(열 수 있는 앱이 없는 경우 등) 토스트로 알립니다. */
const openExternal = (url: string) =>
  openLink(url).then((opened) => opened || toast.error('링크를 열지 못했습니다.'));

/** 값만 보여 주는 줄(누를 수 없음). */
const Row = ({ label, value }: { label: string; value: string }) => (
  <YStack paddingVertical={14} gap={2} accessible accessibilityLabel={`${label}, ${value}`}>
    <AppText size="caption" tone="muted">
      {label}
    </AppText>
    <AppText size="row">{value}</AppText>
  </YStack>
);

/** 누르면 다른 화면이나 브라우저로 가는 줄. */
const LinkRow = ({
  label,
  value,
  onPress,
  testID,
  external = false,
}: {
  label: string;
  value?: string;
  onPress: () => void;
  testID: string;
  // 앱 밖(브라우저)으로 나가는 줄은 링크로 알립니다.
  external?: boolean;
}) => (
  <Touchable
    testID={testID}
    onPress={onPress}
    // 브라우저로 나가는 줄은 link, 앱 안으로 이동하는 줄은 button으로 읽힙니다.
    accessibilityRole={external ? 'link' : 'button'}
    // 앱 안 줄은 보이는 글자(이름·값)가 곧 접근 이름입니다(WCAG 2.5.3). 브라우저로 나가는 줄만 보이는 글자 뒤에 안내를 붙입니다.
    accessibilityLabel={external ? `${label}, 브라우저에서 열기` : undefined}
    paddingVertical={14}
  >
    <XStack alignItems="center" gap={8}>
      <AppText flex={1} size="row">
        {label}
      </AppText>
      {value ? (
        <AppText size="caption" tone="muted">
          {value}
        </AppText>
      ) : null}
      <AppIcon icon={ChevronRight} size={18} color="muted" strokeWidth={1.75} />
    </XStack>
  </Touchable>
);

export const AccountPage = () => {
  const router = useRouter();
  // 세션 저장소에서 아이디만 골라 구독해, 다른 값이 바뀔 때는 다시 그리지 않습니다.
  const username = useSessionStore((state) => state.session?.username ?? '');
  const profile = useProfile();
  // 닉네임이 없으면 아이디를 대신 보여 줍니다.
  const nickname = profile.data?.nickname ?? username;
  // 둘러보기 계정은 비밀번호가 없어 비밀번호·복구 코드 줄을 숨깁니다.
  const isGuest = backend.mode === 'demo' && username === 'guest';
  // ops는 아직 서버에 올리지 못한 변경 대기열입니다.
  const { ops } = useSyncState();
  // 체크리스트 줄에 "n개 챙김" 같은 요약을 보여 주려고 불러옵니다.
  const checklist = useChecklist();
  // 현장 인증 목록입니다. 도착 알림 스위치에 인증한 여행지 id를 넘기는 데 씁니다.
  const checkins = useCheckins();
  // 렌더마다 새 Set을 만들면 이것을 받는 스위치가 늘 바뀐 값으로 보므로 목록이 바뀔 때만 만듭니다.
  const checkedIds = useMemo(
    () => new Set((checkins.data ?? []).map((item) => item.catalogId)),
    [checkins.data],
  );
  const exportData = useExportData();
  // 프로필·체크리스트 요약·현장 인증을 함께 다시 불러옵니다.
  const refresh = useRefresh(profile, checklist, checkins);
  // 데모 모드의 가짜 오프라인 상태를 화면의 스위치와 맞춰 둡니다.
  const [demoOffline, setDemoOfflineState] = useState(isDemoOffline);
  // 로그아웃하면 세션이 비어, 루트 레이아웃이 로그인 화면으로 보냅니다.
  const signOut = useMutation({
    mutationFn: () => backend.auth.signOut(),
    onError: (error) => toast.error(toErrorMessage(error)),
  });
  // 계정 삭제는 서버 데이터까지 지우며, 성공하면 세션이 사라져 로그인 화면으로 돌아갑니다.
  const deleteAccount = useMutation({
    mutationFn: () => backend.auth.deleteAccount(),
    onError: (error) => toast.error(toErrorMessage(error, '계정을 삭제하지 못했습니다.')),
  });

  const confirmDelete = () => {
    // 되돌릴 수 없는 일이라 한 번 더 확인받습니다.
    Alert.alert('계정 삭제', '모든 여행지, 기록, 사진이 영구 삭제되며 되돌릴 수 없습니다.', [
      { text: '취소', style: 'cancel' },
      { text: '계정 삭제', style: 'destructive', onPress: () => deleteAccount.mutate() },
    ]);
  };

  // 올리지 못한 변경이 있으면 기기에 남는다는 것을 알려 준 뒤 로그아웃합니다.
  const confirmSignOut = () => {
    // 대기열이 비었으면 확인 없이 바로 로그아웃합니다.
    if (ops.length === 0) {
      signOut.mutate();
      return;
    }
    Alert.alert(
      '로그아웃',
      `아직 올리지 못한 변경 ${ops.length}건은 이 기기에 남고, 같은 계정으로 다시 로그인하면 이어서 올립니다.`,
      [
        { text: '취소', style: 'cancel' },
        { text: '로그아웃', onPress: () => signOut.mutate() },
      ],
    );
  };

  // isPending은 다음 렌더에야 바뀌어, 빠르게 두 번 누르면 공유 창이 두 번 뜹니다.
  const exporting = useSubmitLock();
  const runExport = (format: 'json' | 'csv') => {
    // 이미 내보내는 중이면 두 번째 누름은 무시합니다.
    if (!exporting.take()) return;
    exportData.mutate(format, {
      onError: (error) => toast.error(toErrorMessage(error, '내보내지 못했습니다.')),
      // 성공이든 실패든 끝나면 잠금을 풉니다.
      onSettled: () => {
        exporting.release();
      },
    });
  };

  // 데모 모드에서 연결이 끊긴 것처럼 흉내 내 오프라인 대기열을 시험해 볼 수 있습니다. 다시 켜면 바로 올립니다.
  const toggleDemoOffline = (next: boolean) => {
    // 앱 전체가 보는 오프라인 흉내 설정에 저장합니다.
    setDemoOffline(next);
    setDemoOfflineState(next);
    // 연결을 되돌리면 쌓인 변경을 바로 올립니다.
    if (!next) void sync.flush({ force: true });
  };

  return (
    <View flex={1} backgroundColor="surface">
      <Header title="MY" hideBack right={<RefreshButton {...refresh} />} />
      {/* 내용이 길어 스크롤합니다. gap은 구역 사이 간격, paddingBottom은 마지막 버튼이 가려지지 않게 하는 여백입니다. */}
      <ScrollView
        contentContainerStyle={{ padding: 20, gap: 24, paddingBottom: 40 }}
        // 아래로 당기면 새로 받습니다.
        refreshControl={pullToRefresh(refresh)}
      >
        <XStack
          testID="my-profile"
          alignItems="center"
          gap={16}
          // 프로필 영역을 하나로 묶어, 스크린리더가 닉네임·아이디·이름을 한 번에 읽습니다.
          accessible
          accessibilityLabel={`${nickname}, 아이디 ${username}${profile.data?.name ? `, 이름 ${profile.data.name}` : ''}`}
        >
          <ProfileAvatar nickname={nickname} uri={profile.data?.avatarUrl ?? null} size={72} />
          <YStack flex={1} gap={2}>
            <AppText size="title">{nickname}</AppText>
            <AppText tone="muted">@{username}</AppText>
            {/* 이름은 본인만 보이는 항목이라 입력했을 때만 보여 줍니다. */}
            {profile.data?.name ? (
              <AppText size="caption" tone="muted">
                {profile.data.name} · 본인만 보임
              </AppText>
            ) : null}
          </YStack>
        </XStack>
        <YStack>
          <LinkRow
            testID="my-profile-edit"
            label="프로필 편집"
            onPress={() => router.push('/profile-edit')}
          />
          <Divider />
          {/* 둘러보기 계정에는 비밀번호·복구 코드 줄을 보여 주지 않습니다. */}
          {isGuest ? null : (
            <>
              <LinkRow
                testID="my-password"
                label="비밀번호 변경"
                onPress={() => router.push('/password')}
              />
              <Divider />
              <LinkRow
                testID="my-recovery-code"
                label="복구 코드 다시 발급"
                onPress={() => router.push('/recovery-code')}
              />
              <Divider />
            </>
          )}
          <LinkRow testID="my-places" label="내 여행지" onPress={() => router.push('/places')} />
          <Divider />
          <LinkRow testID="my-trips" label="내 여정" onPress={() => router.push('/trips')} />
          <Divider />
          <LinkRow
            testID="my-passport"
            label="여행 여권"
            onPress={() => router.push('/passport')}
          />
          <Divider />
          <LinkRow
            testID="my-checklist"
            label="여행 체크리스트"
            value={summarizeChecklist(checklist.data ?? [])}
            onPress={() => router.push('/checklist')}
          />
          <Divider />
          <LinkRow testID="my-stats" label="통계" onPress={() => router.push('/stats')} />
          <Divider />
          <LinkRow
            testID="my-sync"
            label="동기화"
            value={ops.length > 0 ? `${ops.length}건 대기` : '완료'}
            onPress={() => router.push('/sync')}
          />
          <Divider />
          <Row
            label="데이터 저장"
            value={backend.mode === 'demo' ? '데모 모드 (이 기기에 저장)' : '서버 동기화'}
          />
          <Divider />
          <LinkRow
            testID="my-privacy"
            label="개인정보 처리방침"
            external
            onPress={() => openExternal(LINKS.privacyPolicy)}
          />
          <Divider />
          <LinkRow
            testID="my-sources"
            label="출처·라이선스"
            external
            onPress={() => openExternal(LINKS.sources)}
          />
          <Divider />
          <Row label="앱 버전" value={Constants.expoConfig?.version ?? '-'} />
        </YStack>
        {/* 도착 알림 설정입니다. 현장 인증한 여행지 id를 넘겨 줍니다. */}
        <ArrivalAlertSwitch checkedIds={checkedIds} />
        {/* 데모 모드에서만 연결 끊김을 흉내 내는 스위치를 둡니다. */}
        {backend.mode === 'demo' ? (
          <Touchable
            testID="demo-offline"
            onPress={() => toggleDemoOffline(!demoOffline)}
            // 줄 전체를 눌러 켜고 끄도록, 줄에 switch 역할을 주고 아래 상태를 알립니다.
            accessibilityRole="switch"
            accessibilityLabel="데모 모드 연결 끊기"
            accessibilityState={{ checked: demoOffline }}
          >
            <XStack alignItems="center" gap={12} minHeight={44}>
              <AppText flex={1}>데모 모드 연결 끊기</AppText>
              <View
                // 누름은 바깥 Touchable이 받으므로, 스위치는 모양만 보여 주고 스크린리더에서는 숨깁니다.
                pointerEvents="none"
                accessibilityElementsHidden
                importantForAccessibility="no"
                {...webHidden}
              >
                <Switch value={demoOffline} />
              </View>
            </XStack>
          </Touchable>
        ) : null}
        <YStack gap={10}>
          <AppText size="row" tone="ink" bold accessibilityRole="header">
            데이터 내보내기
          </AppText>
          <XStack gap={8}>
            <View flex={1}>
              <Button
                testID="export-csv"
                variant="outline"
                label="기록 CSV"
                // CSV를 보내는 중이면 CSV 버튼에 돌림표, JSON 버튼은 잠깐 막습니다.
                loading={exportData.isPending && exportData.variables === 'csv'}
                disabled={exportData.isPending && exportData.variables !== 'csv'}
                onPress={() => runExport('csv')}
              />
            </View>
            <View flex={1}>
              <Button
                testID="export-json"
                variant="outline"
                label="전체 JSON"
                loading={exportData.isPending && exportData.variables === 'json'}
                disabled={exportData.isPending && exportData.variables !== 'json'}
                onPress={() => runExport('json')}
              />
            </View>
          </XStack>
        </YStack>
        <YStack gap={10}>
          <Button
            testID="sign-out"
            variant="outline"
            label="로그아웃"
            loading={signOut.isPending}
            onPress={confirmSignOut}
          />
          <Button
            testID="delete-account"
            variant="danger"
            label="계정 삭제"
            loading={deleteAccount.isPending}
            onPress={confirmDelete}
          />
        </YStack>
      </ScrollView>
    </View>
  );
};
