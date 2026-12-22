import { useLocalSearchParams, useRouter } from 'expo-router';
import { Alert, ScrollView } from 'react-native';
import { toast } from 'sonner-native';
import { View, XStack, YStack } from 'tamagui';
import { KindBadge } from '@/entities/place';
import { useDeleteRecord, useRecord } from '@/entities/record';
import type { TripRecord } from '@/shared/api';
import { formatDateTime, formatMoney, toErrorMessage } from '@/shared/lib';
import {
  AppText,
  Button,
  Divider,
  Header,
  HeaderTextButton,
  LoadingView,
  Touchable,
  QueryErrorView,
  pullToRefresh,
  RefreshButton,
  useRefresh,
} from '@/shared/ui';
import { PhotoGallery } from '@/widgets/photo-gallery';

/** 이름 붙은 튜플: [이름표, 값] 두 칸 배열입니다. 이름은 읽기 쉽게 붙인 것이고 실제로는 배열입니다. */
type Item = [label: string, value: string];

/** 별점을 ★(채운 별)과 ☆(빈 별) 다섯 칸, 점수 글자로 나타냅니다. */
const stars = (rating: number) => `${'★'.repeat(rating)}${'☆'.repeat(5 - rating)} (${rating}점)`;

/** 기록 분류(실존·환상)에 맞는 구역과 줄을 만듭니다. 값이 빈 줄은 아래 Section이 뺍니다. */
const buildSections = (record: TripRecord): [string, Item[]][] => {
  // 실존·환상 기록에 모두 들어가는 구역입니다.
  const common: [string, Item[]][] = [
    [
      '함께한 사람',
      [
        // 값이 없으면 빈 글자를 넣어, 아래 Section이 그 줄을 뺍니다.
        ['인원', record.partySize ? `${record.partySize}명` : ''],
        ['동행', record.members.join(', ')],
      ],
    ],
    ['감동', [['별점', record.rating ? stars(record.rating) : '']]],
  ];
  // 실존 기록은 인상 깊은 곳·여행 정보를, 환상 기록은 아래의 상상 여행을 더합니다.
  if (record.placeKind === 'real') {
    return [
      ...common,
      ['인상 깊은 곳', [['내용', record.highlights]]],
      [
        '여행 정보',
        [
          ['날씨', record.weather],
          // 0℃도 값이므로 비어 있는지는 null로 가립니다.
          ['기온', record.temperature !== null ? `${record.temperature}℃` : ''],
          ['교통', record.transport],
          ['숙소', record.lodging],
          // 비용은 기록한 통화로 서식을 맞춥니다.
          ['비용', record.cost !== null ? formatMoney(record.cost, record.currency) : ''],
        ],
      ],
    ];
  }
  return [
    ...common,
    [
      '상상 여행',
      [
        ['들어간 길', record.gateway],
        ['만난 존재', record.encounters],
        ['가져온 것', record.souvenir],
      ],
    ],
  ];
};

/** 구역 제목과 [이름표, 값] 줄 묶음을 그립니다. */
const Section = ({ title, items }: { title: string; items: Item[] }) => {
  const filled = items.filter(([, value]) => value);
  // 채운 칸이 하나도 없으면 구역 제목도 그리지 않습니다.
  if (filled.length === 0) return null;
  return (
    <YStack gap={10}>
      <AppText size="row" tone="ink" bold accessibilityRole="header">
        {title}
      </AppText>
      {filled.map(([label, value]) => (
        <XStack key={label} gap={12} accessible accessibilityLabel={`${label}, ${value}`}>
          <AppText width={72} tone="muted">
            {label}
          </AppText>
          <AppText flex={1}>{value}</AppText>
        </XStack>
      ))}
    </YStack>
  );
};

export const RecordDetailPage = () => {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const record = useRecord(id);
  // 당김과 제목 줄의 새로 고침 버튼이 같은 동작을 씁니다.
  const refresh = useRefresh(record);
  const remove = useDeleteRecord();

  // 기록을 아직 못 불러왔으면 오류나 로딩 화면을 먼저 보여 줍니다.
  if (!record.data) {
    return (
      <View flex={1} backgroundColor="surface">
        <Header title="기록" />
        {record.isError ? (
          <QueryErrorView error={record.error} onRetry={() => record.refetch()} />
        ) : (
          <LoadingView />
        )}
      </View>
    );
  }

  const data = record.data;
  const confirmDelete = () => {
    // 되돌릴 수 없으므로 한 번 확인받습니다.
    Alert.alert('기록 삭제', '이 기록과 첨부 사진이 삭제됩니다.', [
      { text: '취소', style: 'cancel' },
      {
        text: '삭제',
        style: 'destructive',
        onPress: () =>
          remove.mutate(id, {
            onSuccess: () => {
              toast.success('기록을 삭제했습니다.');
              // 삭제한 기록의 화면을 닫고 이전 화면으로 돌아갑니다.
              router.back();
            },
            onError: (error) => toast.error(toErrorMessage(error, '삭제하지 못했습니다.')),
          }),
      },
    ]);
  };

  return (
    <View flex={1} backgroundColor="surface">
      <Header
        title="기록"
        right={
          <XStack alignItems="center">
            <HeaderTextButton label="편집" onPress={() => router.push(`/record/${id}/edit`)} />
            <RefreshButton {...refresh} />
          </XStack>
        }
      />
      <ScrollView
        contentContainerStyle={{ paddingBottom: 40 }}
        // 아래로 당기면 새로 받습니다.
        refreshControl={pullToRefresh(refresh)}
      >
        {/* 사진이 있을 때만 갤러리를 맨 위에 보여 줍니다. */}
        {data.photos.length > 0 ? (
          <PhotoGallery photos={data.photos} label={data.title || data.placeName} />
        ) : null}
        <YStack padding={20} gap={8}>
          <KindBadge kind={data.placeKind} />
          {/* 제목을 안 썼으면 장소 이름을 제목으로 씁니다. */}
          <AppText size="headline" accessibilityRole="header" testID="record-title">
            {data.title || data.placeName}
          </AppText>
          <AppText tone="muted">{formatDateTime(data.visitedAt)}</AppText>
          {/* 기록한 장소의 상세 화면으로 가는 링크입니다. */}
          <Touchable
            testID="record-place-link"
            onPress={() => router.push(`/place/${data.placeId}`)}
            accessibilityRole="link"
            accessibilityLabel={`장소 보기, ${data.placeName}`}
            justifyContent="center"
            alignSelf="flex-start"
          >
            <AppText tone="brand">{data.placeName}</AppText>
          </Touchable>
        </YStack>
        <Divider />
        <YStack padding={20} gap={28}>
          {/* 구역마다 값이 있는 줄만 보여 줍니다. 빈 구역은 Section이 그리지 않습니다. */}
          {buildSections(data).map(([title, items]) => (
            <Section key={title} title={title} items={items} />
          ))}
          {/* 메모가 있을 때만 보여 줍니다. */}
          {data.memo ? (
            <YStack gap={10}>
              <AppText size="row" tone="ink" bold accessibilityRole="header">
                메모
              </AppText>
              <AppText>{data.memo}</AppText>
            </YStack>
          ) : null}
          <Button
            testID="record-delete"
            variant="danger"
            label="기록 삭제"
            loading={remove.isPending}
            onPress={confirmDelete}
          />
        </YStack>
      </ScrollView>
    </View>
  );
};
