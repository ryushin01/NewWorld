// 여행지 상세 화면. 사진·소개·현장 인증·지도·이어진 전설·내 기록·엽서 공유를 한 화면에 보여 줍니다.

import dayjs from 'dayjs';
import { Image } from 'expo-image';
import * as Linking from 'expo-linking';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState, type ReactNode } from 'react';
import { Modal, ScrollView, Share } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { toast } from 'sonner-native';
import { View, XStack, YStack, type TamaguiElement } from 'tamagui';
import {
  findDestination,
  linksOf,
  LORE_LABELS,
  Postcard,
  READING_LINKS,
} from '@/entities/destination';
import { KindBadge, KindIcon, usePlaces } from '@/entities/place';
import { RecordRow, useRecords } from '@/entities/record';
import { savedByCatalogId, useToggleWish } from '@/features/destination-save';
import { useAutoPosition } from '@/features/nearby';
import { LINKS } from '@/shared/config';
import {
  distanceKm,
  formatCoordinate,
  openInMaps,
  openLink,
  toErrorMessage,
  useCaptureShare,
  withParticle,
} from '@/shared/lib';
import {
  ActionButton,
  AppIcon,
  AppText,
  BottomCta,
  Button,
  Divider,
  Header,
  ListRow,
  MessageView,
  Tag,
  Touchable,
  ArrowLeft,
  ExternalLink,
  Heart,
  Mail,
  MapPin,
  Share2,
  pullToRefresh,
  RefreshButton,
  useRefresh,
} from '@/shared/ui';
import { CheckInPanel } from '@/widgets/check-in-panel';
import { MiniMap } from '@/widgets/place-map';

/** 한자·그리스 문자 원어명에는 라틴 전용 글꼴을 쓰지 않습니다. \p{Script=Latin}은 유니코드 문자 종류로 찾는 정규식(u 플래그)입니다. */
const isLatin = (text: string) => /^[\p{Script=Latin}\p{N}\s.,'’-]+$/u.test(text);

/** 사진을 이만큼(px) 지나 스크롤하면 위에 제목 줄을 띄웁니다. */
const SOLID_AFTER = 230;
/** 여행지에서 이 거리(km) 안이면 "지금 현장에 있어요" 안내를 띄웁니다. */
const ON_SITE_KM = 5;

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <YStack gap={8}>
    <AppText size="row" tone="ink" bold accessibilityRole="header">
      {title}
    </AppText>
    {children}
  </YStack>
);

const BulletList = ({ items }: { items: string[] }) => (
  <YStack gap={6}>
    {items.map((item) => (
      <XStack key={item} gap={8} accessible accessibilityLabel={item}>
        <AppText tone="muted">•</AppText>
        <AppText flex={1}>{item}</AppText>
      </XStack>
    ))}
  </YStack>
);

const LinkLine = ({ label, url }: { label: string; url: string }) => (
  <Touchable
    onPress={() => openLink(url).then((opened) => opened || toast.error('링크를 열지 못했습니다.'))}
    accessibilityRole="link"
    accessibilityLabel={`${label}, 브라우저에서 열기`}
    justifyContent="center"
  >
    <AppText size="caption" tone="brand">
      {label}
    </AppText>
  </Touchable>
);

export const DestinationDetailPage = () => {
  const router = useRouter();
  // 상태 표시줄(노치) 높이입니다. 스크롤 영역과 고정 버튼의 위치를 여기에 맞춥니다.
  const { top } = useSafeAreaInsets();
  // 경로 /destination/[id]의 id를 꺼냅니다.
  const { id } = useLocalSearchParams<{ id: string }>();
  // 앱에 들어 있는 카탈로그에서 여행지를 찾습니다. 없으면 아래에서 안내 화면을 보여 줍니다.
  const destination = findDestination(id);
  // 내가 저장한 장소 목록입니다. 가고 싶어요·기록 수를 알아내는 데 씁니다.
  const places = usePlaces();
  // 하트를 누르면 저장하거나 저장을 취소하는 요청입니다.
  const toggleWish = useToggleWish();
  // 카탈로그 id로 내가 저장한 여행지(가고 싶어요·다녀옴)를 찾습니다.
  const saved = savedByCatalogId(places.data ?? []).get(id);
  const records = useRecords(saved?.id);
  // 아직 저장하지 않은 여행지면 기록도 없습니다(전체 목록을 장소 없이 거르지 않게).
  const myRecords = saved ? (records.data ?? []) : [];
  // 가고 싶어요·다녀옴(장소)과 내 기록을 다시 불러옵니다. 저장하지 않은 여행지는 기록 조회를 뺍니다.
  const refresh = useRefresh(places, saved && records);
  // 사진을 지나 스크롤했는지 여부입니다. 위에 제목 줄을 띄우는 데 씁니다.
  const [solid, setSolid] = useState(false);
  // 엽서 뷰를 이미지로 찍을 때 가리킬 ref입니다.
  const postcard = useRef<TamaguiElement>(null);
  const [postcardOpen, setPostcardOpen] = useState(false);
  // 이미지로 찍는 동안 다시 누르면 공유 창이 겹치므로 공통 훅이 ref로 막습니다.
  const { share, sharing } = useCaptureShare();

  const sharePostcard = async () => {
    if (!(await share(postcard, { dialogTitle: '엽서 공유' }))) {
      toast.error('엽서를 만들지 못했습니다.');
    }
  };
  // 위치 권한을 이미 줬을 때만 읽어 "지금 현장에 있어요"를 띄웁니다.
  const position = useAutoPosition();

  // 훅은 늘 같은 순서로 불러야 하므로, 위의 훅을 모두 부른 뒤에 일찍 돌아갑니다.
  if (!destination) {
    return (
      <View flex={1} backgroundColor="surface">
        <Header title="여행지" />
        <MessageView message="여행지를 찾을 수 없습니다." />
      </View>
    );
  }

  const coordinate = { latitude: destination.latitude, longitude: destination.longitude };
  // 가고 싶어요에 담았는지 여부입니다.
  const wished = saved?.wishlisted ?? false;
  // 환상 세계 여행지는 지도·거리 안내 문구가 다릅니다.
  const fantasy = destination.realm === 'fantasy';
  // 환상 세계는 좌표가 연고지라서, 실존 유적에 가까울 때만 현장 안내를 켭니다.
  const onSite = !fantasy && !!position && distanceKm(position, destination) <= ON_SITE_KM;
  // 이어진 전설 중 카탈로그에 없는 id는 flatMap에서 빈 배열을 돌려 걸러 냅니다.
  const links = linksOf(destination.id).flatMap((link) => {
    const target = findDestination(link.id);
    return target ? [{ target, note: link.note }] : [];
  });
  // 환상 세계 여행지에 이어 읽을 책 링크가 있으면 보여 줍니다.
  const reading = READING_LINKS[destination.id] ?? [];

  return (
    <View flex={1} backgroundColor="surface">
      <ScrollView
        // 상태 표시줄 높이(top)만큼 내려, 위에 얹는 제목 줄·버튼과 같은 기준으로 맞춥니다.
        style={{ marginTop: top }}
        contentContainerStyle={{ paddingBottom: 32 }}
        // 아래로 당기면 새로 받습니다.
        refreshControl={pullToRefresh(refresh)}
        // 스크롤 이벤트를 64ms마다 한 번만 받아 상태를 덜 바꿉니다.
        scrollEventThrottle={64}
        onScroll={(event) => {
          const next = event.nativeEvent.contentOffset.y > SOLID_AFTER;
          // 값이 바뀔 때만 상태를 바꿔, 스크롤하는 동안 계속 다시 그리지 않습니다.
          if (next !== solid) setSolid(next);
        }}
      >
        <View height={300} backgroundColor="surfaceMuted">
          <Image
            source={destination.image}
            style={{ width: '100%', height: '100%' }}
            // 비율을 유지한 채 영역을 꽉 채우고 넘치는 부분은 잘라 냅니다.
            contentFit="cover"
            accessible
            accessibilityLabel={`${withParticle(destination.name, '을/를')} 담은 사진`}
            // 색 반전 모드에서도 사진 색을 뒤집지 않게 합니다.
            accessibilityIgnoresInvertColors
          />
        </View>
        <YStack padding={20} gap={10}>
          <KindBadge kind={destination.realm} />
          <AppText size="headline" accessibilityRole="header" testID="destination-title">
            {destination.name}
          </AppText>
          <AppText tone="muted" latin={isLatin(destination.originalName)}>
            {destination.originalName}
          </AppText>
          <AppText tone="ink">{destination.tagline}</AppText>
          <XStack gap={6} flexWrap="wrap">
            <Tag label={LORE_LABELS[destination.lore]} />
            <Tag label={destination.group} />
            <Tag label={destination.era} />
          </XStack>
          {/* 실존 유적에 얽힌 전설이 있을 때만 한 줄 소개를 보여 줍니다. */}
          {destination.realm === 'real' && destination.loreNote ? (
            <AppText testID="destination-lore-note" size="caption" tone="muted">
              얽힌 이야기: {destination.loreNote}
            </AppText>
          ) : null}
        </YStack>
        <XStack paddingHorizontal={20} paddingBottom={12}>
          <ActionButton
            // 환상 세계는 실제 위치가 아니라 연고지를 지도 앱에서 엽니다.
            label={fantasy ? '연고지 지도' : '지도 앱'}
            icon={ExternalLink}
            onPress={() =>
              openInMaps(destination).then(
                (opened) => opened || toast.error('지도 앱을 열지 못했습니다.'),
              )
            }
          />
          <ActionButton label="엽서" icon={Mail} onPress={() => setPostcardOpen(true)} />
          <ActionButton
            label="공유"
            icon={Share2}
            onPress={() =>
              Share.share({
                // 공유 문구에 앱으로 돌아오는 딥링크(Linking.createURL)를 넣습니다.
                message: `${destination.name}\n${destination.tagline}\n${Linking.createURL(`/destination/${destination.id}`)}`,
              })
            }
          />
        </XStack>
        <CheckInPanel destination={destination} />
        {/* 현장 근처일 때만 바로 기록을 남기는 안내를 보여 줍니다. */}
        {onSite ? (
          <View paddingHorizontal={20} paddingBottom={12}>
            <Touchable
              testID="destination-on-site"
              onPress={() => router.push(`/record/new?catalogId=${destination.id}`)}
              accessibilityLabel="지금 현장에 있어요, 바로 기록 남기기"
              backgroundColor="brandSoft"
              borderRadius={8}
              padding={14}
              justifyContent="center"
            >
              <AppText tone="ink" bold>
                지금 현장에 있어요. 바로 기록을 남겨 보세요.
              </AppText>
            </Touchable>
          </View>
        ) : null}
        <View height={8} backgroundColor="surfaceMuted" />
        <YStack padding={20} gap={24}>
          <Section title="소개">
            <AppText>{destination.overview}</AppText>
          </Section>
          <Section title={fantasy ? '이곳의 풍경' : '볼거리'}>
            <BulletList items={destination.highlights} />
          </Section>
          {/* 판별 유니언이라 이 안에서는 bestSeason·tips(실존 전용)를, 아래에서는 origin·gateways(환상 전용)를 읽을 수 있습니다. */}
          {destination.realm === 'real' ? (
            <>
              <Section title="가기 좋은 때">
                <AppText>{destination.bestSeason}</AppText>
              </Section>
              <Section title="여행 팁">
                <BulletList items={destination.tips} />
                <AppText size="caption" tone="muted">
                  입장권, 운영 시간, 여행경보는 바뀔 수 있으니 떠나기 전에 공식 안내를 확인하세요.
                </AppText>
                <LinkLine label="외교부 해외안전여행 열기" url="https://www.0404.go.kr/" />
              </Section>
            </>
          ) : (
            <>
              <Section title="처음 기록된 곳">
                <AppText>{destination.origin}</AppText>
              </Section>
              <Section title="이곳으로 가는 길">
                <BulletList items={destination.gateways} />
                {/* 이 여행지를 다룬 책 링크입니다. */}
                {reading.map((book) => (
                  <LinkLine key={book.url} label={`읽기: ${book.label}`} url={book.url} />
                ))}
              </Section>
            </>
          )}
          <Section title={fantasy ? '현실의 연고지' : '위치'}>
            <XStack gap={6}>
              <AppIcon icon={MapPin} size={18} color="muted" strokeWidth={1.75} />
              <YStack flex={1}>
                <AppText>{destination.location}</AppText>
                <AppText size="caption" tone="muted">
                  위도·경도 {formatCoordinate(destination.latitude, destination.longitude)}
                </AppText>
              </YStack>
            </XStack>
            {/* 환상 세계는 연고지 좌표에 대한 설명을 덧붙입니다. */}
            {destination.realm === 'fantasy' ? (
              <AppText testID="destination-location-note">{destination.locationNote}</AppText>
            ) : null}
            <View
              height={180}
              borderRadius={12}
              overflow="hidden"
              accessible
              accessibilityLabel={`${destination.name} 위치 지도`}
            >
              {/* 지도가 보여 줄 위도·경도 폭(delta)입니다. 작을수록 확대됩니다. */}
              <MiniMap coordinate={coordinate} kind={destination.realm} delta={0.4} />
            </View>
          </Section>
        </YStack>
        {/* 이어진 전설이 있을 때만 목록을 보여 줍니다. */}
        {links.length > 0 ? (
          <>
            <View height={8} backgroundColor="surfaceMuted" />
            <AppText size="title" padding={20} paddingBottom={6} accessibilityRole="header">
              전설의 현장
            </AppText>
            {links.map(({ target, note }) => (
              <ListRow
                key={target.id}
                testID={`related-${target.id}`}
                title={target.name}
                subtitle={note}
                icon={<KindIcon kind={target.realm} />}
                chevron
                onPress={() => router.push(`/destination/${target.id}`)}
              />
            ))}
          </>
        ) : null}
        <View height={8} backgroundColor="surfaceMuted" />
        <AppText size="title" padding={20} paddingBottom={6} accessibilityRole="header">
          내 기록 {myRecords.length}건
        </AppText>
        {/* 내 기록이 있으면 목록을, 없으면 안내 문구를 보여 줍니다. */}
        {myRecords.length > 0 ? (
          myRecords.map((record, index) => (
            <View key={record.id}>
              {index > 0 ? <Divider inset={20} /> : null}
              <RecordRow record={record} onPress={() => router.push(`/record/${record.id}`)} />
            </View>
          ))
        ) : (
          <AppText tone="muted" textAlign="center" padding={24}>
            {fantasy ? '아직 이곳을 여행한 기록이 없습니다.' : '아직 다녀온 기록이 없습니다.'}
          </AppText>
        )}
        {/* 사진·참고 자료의 출처는 화면이 아니라 README와 docs/credits.md에 두고, 여기서는 그곳으로 잇습니다. */}
        <YStack padding={20} gap={6}>
          <LinkLine label="자료·사진 출처 (README)" url={LINKS.sources} />
        </YStack>
      </ScrollView>
      {/* 사진을 지나 스크롤하면 위에 제목 줄을 덮어 보여 줍니다. */}
      {solid ? (
        <View
          position="absolute"
          top={0}
          left={0}
          right={0}
          // 상태 표시줄 높이 위에 제목 줄 60px을 더합니다.
          height={top + 60}
          backgroundColor="surface"
          borderBottomWidth={1}
          borderBottomColor="line"
          justifyContent="flex-end"
          alignItems="center"
          paddingBottom={18}
        >
          {/* 긴 이름은 한 줄로 줄이고 폭을 제한합니다. */}
          <AppText size="row" tone="ink" numberOfLines={1} maxWidth="60%">
            {destination.name}
          </AppText>
        </View>
      ) : null}
      {/* 뒤로 가기·가고 싶어요 버튼은 스크롤해도 제자리에 있도록 사진 위에 absolute로 띄웁니다. */}
      <View position="absolute" top={top + 8} left={16}>
        <Touchable
          onPress={() => router.back()}
          accessibilityLabel="뒤로 가기"
          width={44}
          height={44}
          borderRadius={22}
          backgroundColor="surface"
          alignItems="center"
          justifyContent="center"
        >
          <AppIcon icon={ArrowLeft} size={24} color="ink" strokeWidth={1.75} />
        </Touchable>
      </View>
      {/* 당길 수 없는 환경을 위한 새로 고침 버튼입니다. 가고 싶어요 버튼 왼쪽에 같은 모양으로 둡니다. */}
      <View position="absolute" top={top + 8} right={68}>
        <RefreshButton {...refresh} floating />
      </View>
      <View position="absolute" top={top + 8} right={16}>
        <Touchable
          testID="destination-wish"
          onPress={() =>
            toggleWish(destination, {
              onError: (error) => toast.error(toErrorMessage(error, '저장하지 못했습니다.')),
            })
          }
          accessibilityRole="button"
          accessibilityLabel={`${destination.name} 가고 싶어요`}
          // 스크린리더가 켜짐(가고 싶어요 저장됨) 여부를 함께 읽습니다.
          accessibilityState={{ selected: wished }}
          width={44}
          height={44}
          borderRadius={22}
          backgroundColor="surface"
          alignItems="center"
          justifyContent="center"
        >
          <AppIcon
            icon={Heart}
            size={22}
            color={wished ? 'danger' : 'ink'}
            // 저장했으면 하트를 색으로 채웁니다.
            fill={wished ? 'danger' : undefined}
            strokeWidth={1.75}
          />
        </Touchable>
      </View>
      {/* 엽서는 미리 보여 준 뒤 보이는 그대로 이미지로 찍어 공유합니다. iOS는 화면 밖 뷰를 찍지 못합니다. */}
      <Modal
        visible={postcardOpen}
        transparent
        // 어두운 배경(아래 View)이 부드럽게 나타납니다.
        animationType="fade"
        // 안드로이드 뒤로 가기 버튼으로 모달을 닫습니다.
        onRequestClose={() => setPostcardOpen(false)}
      >
        <View
          flex={1}
          backgroundColor="rgba(0,0,0,0.6)"
          alignItems="center"
          justifyContent="center"
          padding={16}
          // iOS에서 모달 밖 요소를 스크린리더가 읽지 않게 합니다.
          accessibilityViewIsModal
        >
          <YStack gap={16} alignItems="center">
            <Postcard
              // 이 엽서 뷰를 이미지로 찍어 공유합니다.
              ref={postcard}
              destination={destination}
              dateLabel={dayjs().format('YYYY. M. D.')}
            />
            <XStack gap={8} width={360} maxWidth="100%">
              <View flex={1}>
                <Button
                  testID="postcard-close"
                  variant="outline"
                  label="닫기"
                  onPress={() => setPostcardOpen(false)}
                />
              </View>
              <View flex={1}>
                <Button
                  testID="postcard-share"
                  label="엽서 공유"
                  loading={sharing}
                  onPress={sharePostcard}
                />
              </View>
            </XStack>
          </YStack>
        </View>
      </Modal>
      <BottomCta
        testID="destination-add-record"
        label={fantasy ? '상상 여행기 쓰기' : '여행 기록 쓰기'}
        onPress={() => router.push(`/record/new?catalogId=${destination.id}`)}
      />
    </View>
  );
};
