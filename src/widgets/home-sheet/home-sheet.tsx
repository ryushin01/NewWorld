// 지도 탭 아래에서 끌어 올리는 시트의 내용입니다. 평소에는 검색·분류·최근 기록(HomeContent),
// 핀을 누르면 그 장소의 요약(PlaceSummary)을 보여 줍니다.

import { BottomSheetScrollView } from '@gorhom/bottom-sheet';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { ScrollView } from 'react-native';
import { View, XStack, YStack } from 'tamagui';
import { summarizeChecklist, useChecklist } from '@/entities/checklist';
import { KindBadge } from '@/entities/place';
import { findDestination } from '@/entities/destination';
import { RecordRow, useRecords } from '@/entities/record';
import type { Place, PlaceKind } from '@/shared/api';
import { formatDate } from '@/shared/lib';
import {
  AppIcon,
  AppText,
  Button,
  Chip,
  Divider,
  Tag,
  Touchable,
  ArrowRight,
  ChevronRight,
  ListChecks,
  MapPin,
  Square,
  X,
} from '@/shared/ui';

/** 'verified'는 현장 인증한 여행지만 보여 주는 분류입니다. */
export type KindFilter = PlaceKind | 'all' | 'verified';

const FILTERS: { value: KindFilter; label: string }[] = [
  { value: 'all', label: '전체' },
  { value: 'real', label: '실존' },
  { value: 'fantasy', label: '환상' },
  { value: 'verified', label: '현장 인증' },
];

type HomeContentProps = {
  filter: KindFilter;
  onChangeFilter: (next: KindFilter) => void;
  tags: string[];
  tag: string | null;
  onChangeTag: (next: string | null) => void;
};

export const HomeContent = ({
  filter,
  onChangeFilter,
  tags,
  tag,
  onChangeTag,
}: HomeContentProps) => {
  const router = useRouter();
  const records = useRecords();
  const checklist = useChecklist();
  // '10개 중 3개 챙김'처럼 체크리스트 진행 상황(목록이 여럿이면 '목록 2개')을 한 줄로 만듭니다. 항목이 없으면 undefined입니다.
  const checklistSummary = summarizeChecklist(checklist.data ?? []);
  // 최근 기록 5개. 실존·환상 분류를 고르면 그 기록만 남깁니다(현장 인증 분류는 기록을 거르지 않음).
  const visible = (records.data ?? [])
    .filter((record) => filter === 'all' || filter === 'verified' || record.placeKind === filter)
    .slice(0, 5);

  return (
    // 바텀 시트 안에서는 일반 ScrollView 대신 이것을 써야 시트 끌기와 스크롤이 서로 다투지 않습니다.
    <BottomSheetScrollView contentContainerStyle={{ paddingBottom: 32 }}>
      <YStack paddingHorizontal={20} paddingTop={8} gap={14}>
        <AppText size="title" accessibilityRole="header">
          오늘은 어디로 떠나볼까요?
        </AppText>
        {/* 입력 칸처럼 보이지만 누르면 검색 화면으로 가는 버튼입니다(시트 안에서 키보드를 열지 않음). */}
        <Touchable
          testID="home-search"
          onPress={() => router.push('/search')}
          accessibilityLabel="여행지나 장소 검색"
          height={56}
          borderRadius={28}
          backgroundColor="brandSoft"
          paddingHorizontal={22}
          justifyContent="center"
        >
          <XStack alignItems="center" gap={12}>
            <AppIcon icon={Square} size={10} color="ink" fill="ink" />
            <AppText flex={1} tone="muted">
              여행지나 장소 검색
            </AppText>
            <AppIcon icon={ArrowRight} size={22} color="ink" strokeWidth={1.5} />
          </XStack>
        </Touchable>
        {/* 하나만 고르는 칩 묶음임을 화면 낭독기에 알립니다. */}
        <XStack gap={8} accessibilityRole="radiogroup" accessibilityLabel="지도 핀 분류">
          {FILTERS.map((item) => (
            <Chip
              key={item.value}
              testID={`filter-${item.value}`}
              label={item.label}
              selected={filter === item.value}
              onPress={() => onChangeFilter(item.value)}
            />
          ))}
        </XStack>
        {/* 태그가 하나도 없으면 태그 줄을 그리지 않고, 많으면 옆으로 스크롤합니다. */}
        {tags.length > 0 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <XStack gap={8} accessibilityRole="radiogroup" accessibilityLabel="지도 핀 태그">
              {tags.map((item) => (
                <Chip
                  key={item}
                  testID={`filter-tag-${item}`}
                  label={`#${item}`}
                  selected={tag === item}
                  // 고른 태그를 다시 누르면 선택을 풉니다.
                  onPress={() => onChangeTag(tag === item ? null : item)}
                />
              ))}
            </XStack>
          </ScrollView>
        ) : null}
        <Touchable
          testID="home-checklist"
          onPress={() => router.push('/checklist')}
          accessibilityLabel={`여행 체크리스트${checklistSummary ? `, ${checklistSummary}` : ''}`}
          justifyContent="center"
        >
          <XStack alignItems="center" gap={10}>
            <AppIcon icon={ListChecks} size={20} color="ink" strokeWidth={1.75} />
            <AppText flex={1} tone="ink">
              여행 체크리스트
            </AppText>
            {checklistSummary ? (
              <AppText size="caption" tone="muted">
                {checklistSummary}
              </AppText>
            ) : null}
            <AppIcon icon={ChevronRight} size={18} color="muted" strokeWidth={1.75} />
          </XStack>
        </Touchable>
      </YStack>
      {/* 구역을 나누는 두꺼운 회색 띠입니다. */}
      <View height={8} backgroundColor="surfaceMuted" marginTop={18} />
      <XStack
        paddingHorizontal={20}
        paddingTop={18}
        paddingBottom={6}
        alignItems="center"
        justifyContent="space-between"
      >
        <AppText size="row" tone="ink" bold accessibilityRole="header">
          최근 기록
        </AppText>
        <Touchable
          testID="home-all-records"
          onPress={() => router.push('/records')}
          accessibilityLabel="전체 기록 보기"
          justifyContent="center"
        >
          <AppText size="caption" tone="brand">
            전체 보기
          </AppText>
        </Touchable>
      </XStack>
      {/* 기록이 없으면 안내 문구, 있으면 줄마다 구분선과 함께 보여 줍니다. */}
      {visible.length === 0 ? (
        <AppText tone="muted" paddingHorizontal={20} paddingVertical={24} textAlign="center">
          아직 기록이 없습니다. 핀을 눌러 첫 여행을 남겨 보세요.
        </AppText>
      ) : (
        // 첫 줄 위에는 구분선을 두지 않습니다.
        visible.map((record, index) => (
          <View key={record.id}>
            {index > 0 ? <Divider inset={20} /> : null}
            <RecordRow record={record} onPress={() => router.push(`/record/${record.id}`)} />
          </View>
        ))
      )}
    </BottomSheetScrollView>
  );
};

/** 핀을 눌렀을 때 보여 주는 간결한 장소 정보입니다. */
export const PlaceSummary = ({ place, onClose }: { place: Place; onClose: () => void }) => {
  const router = useRouter();
  // 카탈로그 여행지에서 온 핀이면 사진과 한 줄 소개를 함께 보여 줍니다.
  const destination = place.catalogId ? findDestination(place.catalogId) : undefined;
  return (
    <BottomSheetScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 24 }}>
      {/* 다른 핀을 누르면 내용이 바뀌므로 화면 낭독기에 알려 줍니다(Android). */}
      <YStack gap={10} testID="place-summary" accessibilityLiveRegion="polite">
        <XStack alignItems="flex-start" justifyContent="space-between">
          <YStack flex={1} gap={6} paddingTop={4}>
            <KindBadge kind={place.kind} />
            <AppText size="title" accessibilityRole="header" numberOfLines={2}>
              {place.name}
            </AppText>
          </YStack>
          <Touchable
            testID="place-summary-close"
            onPress={onClose}
            accessibilityLabel="장소 요약 닫기"
            alignItems="center"
            justifyContent="center"
          >
            <AppIcon icon={X} size={22} color="ink" strokeWidth={1.75} />
          </Touchable>
        </XStack>
        <XStack gap={6} alignItems="center">
          <AppIcon icon={MapPin} size={16} color="muted" strokeWidth={1.75} />
          <AppText flex={1} size="caption" tone="muted" numberOfLines={1}>
            {place.address || '주소 없음'}
          </AppText>
        </XStack>
        <AppText size="caption" tone="ink">
          기록 {place.recordCount}건
          {place.lastVisitedAt ? ` · 최근 방문 ${formatDate(place.lastVisitedAt)}` : ''}
        </AppText>
        {/* 카탈로그 여행지일 때만 사진·소개 줄을 그립니다. */}
        {destination ? (
          <XStack gap={12} alignItems="center">
            {/* accessibilityLabel=""은 장식 이미지라 읽지 않게 합니다. 이름은 위 제목이 알려 줍니다. */}
            <Image
              source={destination.image}
              style={{ width: 72, height: 72, borderRadius: 8 }}
              contentFit="cover"
              accessibilityLabel=""
              accessibilityIgnoresInvertColors
            />
            <AppText flex={1} numberOfLines={3}>
              {destination.tagline}
            </AppText>
          </XStack>
        ) : null}
        {/* 메모는 있을 때만, 두 줄까지 보여 줍니다. */}
        {place.memo ? <AppText numberOfLines={2}>{place.memo}</AppText> : null}
        {/* 태그는 시트가 길어지지 않게 네 개까지만 보여 줍니다. */}
        {place.tags.length > 0 ? (
          <XStack gap={6} flexWrap="wrap">
            {place.tags.slice(0, 4).map((tag) => (
              <Tag key={tag} label={tag} />
            ))}
          </XStack>
        ) : null}
        <XStack gap={8} marginTop={4}>
          <View flex={1}>
            <Button
              testID="summary-add-record"
              variant="outline"
              label="기록 추가"
              // 카탈로그 여행지는 catalogId로, 직접 만든 장소는 placeId로 기록 작성 화면을 엽니다.
              onPress={() =>
                router.push(
                  place.catalogId
                    ? `/record/new?catalogId=${place.catalogId}`
                    : `/record/new?placeId=${place.id}`,
                )
              }
            />
          </View>
          <View flex={1}>
            <Button
              testID="summary-more"
              label="더보기"
              onPress={() =>
                router.push(
                  place.catalogId ? `/destination/${place.catalogId}` : `/place/${place.id}`,
                )
              }
            />
          </View>
        </XStack>
      </YStack>
    </BottomSheetScrollView>
  );
};
