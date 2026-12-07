// 여행 여권 화면. 요약 카드(공유 가능), 기념 뱃지, 실존·환상 도장 칸을 보여 줍니다.

import dayjs from 'dayjs';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { ScrollView } from 'react-native';
import { toast } from 'sonner-native';
import { View, XStack, YStack, type TamaguiElement } from 'tamagui';
import { useCheckins } from '@/entities/checkin';
import { DESTINATIONS, Stamp } from '@/entities/destination';
import { ProfileAvatar, useProfile } from '@/entities/profile';
import { usePlaces } from '@/entities/place';
import { BadgeMedal, BadgeShare, evaluateBadges } from '@/features/badges';
import { savedByCatalogId } from '@/features/destination-save';
import { useCaptureShare } from '@/shared/lib';
import { AppText, Button, Header } from '@/shared/ui';

const COLUMNS = 3;
const GUTTER = 20;
/** 도장 지름. 칸은 기념 뱃지처럼 3등분하고 가운데에 맞춥니다. */
const STAMP_SIZE = 96;
const RECENT_LIMIT = 5;

export const PassportPage = () => {
  const router = useRouter();
  const places = usePlaces();
  const checkins = useCheckins();
  const profileQuery = useProfile();
  const profile = profileQuery.data;
  // 처음 불러오는 중에는 카드가 아직 완성되지 않았습니다. 로그인 전처럼 조회하지 않는 상태는 기다리지 않습니다.
  const profileLoading = profileQuery.isPending && profileQuery.fetchStatus !== 'idle';
  const nickname = profile?.nickname;
  // 프로필 사진이 뜨기 전에 찍으면 사진이 빠지므로 준비될 때까지 여권 공유를 막습니다.
  // 사진 주소가 바뀌면 새 사진을 기다리도록, 준비된 주소를 기억해 지금 주소와 비교합니다.
  const avatarUrl = profile?.avatarUrl ?? null;
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);
  const markAvatarLoaded = () => setLoadedUrl(avatarUrl);
  const avatarReady = !profileLoading && (!avatarUrl || loadedUrl === avatarUrl);
  const card = useRef<TamaguiElement>(null);
  // 상태로만 막으면 다음 렌더 전의 두 번째 누름이 공유 창을 또 엽니다. 공통 훅이 ref로 잠급니다.
  const { share: captureShare, sharing } = useCaptureShare();
  const [badgeShareOpen, setBadgeShareOpen] = useState(false);

  const saved = useMemo(() => savedByCatalogId(places.data ?? []), [places.data]);
  // 기록으로 다녀온 해. 기록이 없으면 null입니다.
  const yearOf = (id: string) => {
    const place = saved.get(id);
    return place && place.recordCount > 0 && place.lastVisitedAt
      ? dayjs(place.lastVisitedAt).year()
      : null;
  };
  const verified = useMemo(
    () => new Map((checkins.data ?? []).map((item) => [item.catalogId, item.checkedAt])),
    [checkins.data],
  );
  const badges = useMemo(() => evaluateBadges(checkins.data ?? []), [checkins.data]);
  const earned = badges.filter((item) => item.earned);
  const stamped = DESTINATIONS.filter((item) => verified.has(item.id) || yearOf(item.id) !== null);
  const count = (realm: 'real' | 'fantasy') =>
    `${stamped.filter((item) => item.realm === realm).length}/${
      DESTINATIONS.filter((item) => item.realm === realm).length
    }`;

  const share = async () => {
    if (!(await captureShare(card, { dialogTitle: '신세계 여권 공유', format: 'png' }))) {
      toast.error('여권을 공유하지 못했습니다.');
    }
  };

  // 도장 구역을 그리는 함수. 실존·환상 두 번 씁니다.
  const section = (realm: 'real' | 'fantasy', title: string) => (
    <YStack gap={12}>
      <AppText size="title" accessibilityRole="header">
        {title} {count(realm)}
      </AppText>
      {/* 기념 뱃지와 같은 3단 그리드. 웹은 #root 너비가 창보다 좁아 창 너비 대신 비율로 칸을 나눕니다. */}
      <XStack flexWrap="wrap" justifyContent="center" rowGap={16}>
        {DESTINATIONS.filter((item) => item.realm === realm).map((item) => (
          <View key={item.id} width={`${100 / COLUMNS}%`} alignItems="center">
            <Stamp
              destination={item}
              year={yearOf(item.id)}
              verifiedAt={verified.get(item.id) ?? null}
              size={STAMP_SIZE}
              onPress={() => router.push(`/destination/${item.id}`)}
            />
          </View>
        ))}
      </XStack>
    </YStack>
  );

  return (
    <View flex={1} backgroundColor="surface">
      <Header title="여행 여권" />
      <ScrollView contentContainerStyle={{ padding: GUTTER, gap: 28, paddingBottom: 40 }}>
        <YStack gap={12}>
          {/* 이 카드를 PNG로 찍어 공유합니다. */}
          <View ref={card} collapsable={false} backgroundColor="ink" borderRadius={16} padding={20}>
            <YStack gap={14}>
              <XStack gap={12} alignItems="center">
                {profile ? (
                  <ProfileAvatar
                    nickname={profile.nickname}
                    uri={profile.avatarUrl}
                    size={52}
                    onReady={markAvatarLoaded}
                  />
                ) : null}
                <AppText size="headline" tone="inverse" flex={1}>
                  {nickname ? `${nickname}의 신세계 여행 여권` : '신세계 여행 여권'}
                </AppText>
              </XStack>
              <AppText tone="inverse" testID="passport-summary">
                실존 유적 {count('real')} · 환상 세계 {count('fantasy')}
              </AppText>
              <AppText tone="inverse" testID="passport-badges-summary">
                현장 인증 {verified.size} · 기념 뱃지 {earned.length}/{badges.length}
              </AppText>
              <XStack gap={8}>
                {stamped.slice(0, RECENT_LIMIT).map((item) => (
                  <Image
                    key={item.id}
                    source={item.image}
                    style={{ width: 48, height: 48, borderRadius: 24 }}
                    contentFit="cover"
                    accessibilityLabel=""
                    accessibilityIgnoresInvertColors
                  />
                ))}
              </XStack>
            </YStack>
          </View>
          <XStack gap={8}>
            <View flex={1}>
              <Button
                testID="passport-share"
                variant="outline"
                label="여권 공유"
                loading={sharing}
                disabled={!avatarReady}
                onPress={share}
              />
            </View>
            <View flex={1}>
              <Button
                testID="passport-badge-share"
                variant="outline"
                label="뱃지 공유"
                disabled={earned.length === 0}
                onPress={() => setBadgeShareOpen(true)}
              />
            </View>
          </XStack>
        </YStack>
        <YStack gap={12}>
          <AppText size="title" accessibilityRole="header">
            기념 뱃지 {earned.length}/{badges.length}
          </AppText>
          <AppText size="caption" tone="muted">
            여행지 상세에서 현장 인증을 하면 스탬프와 함께 뱃지를 모을 수 있어요.
          </AppText>
          {/* 받은 뱃지를 먼저, 못 받은 뱃지를 뒤에 놓습니다. */}
          <XStack flexWrap="wrap" justifyContent="center" rowGap={12} testID="passport-badges">
            {[...earned, ...badges.filter((item) => !item.earned)].map((status) => (
              <View key={status.badge.id} width={`${100 / COLUMNS}%`} alignItems="center">
                <BadgeMedal status={status} size={64} />
              </View>
            ))}
          </XStack>
        </YStack>
        {section('real', '실존 유적')}
        {section('fantasy', '환상 세계')}
      </ScrollView>
      <BadgeShare
        statuses={badges}
        owner={profile}
        ownerLoading={profileLoading}
        visible={badgeShareOpen}
        onClose={() => setBadgeShareOpen(false)}
      />
    </View>
  );
};
