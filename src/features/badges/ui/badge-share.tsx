import dayjs from 'dayjs';
import { useRef, useState } from 'react';
import { Modal } from 'react-native';
import { toast } from 'sonner-native';
import { View, XStack, YStack, type TamaguiElement } from 'tamagui';
import { useCaptureShare } from '@/shared/lib';
import { Button } from '@/shared/ui';
import type { BadgeStatus } from '../model/badges';
import { BadgeCard, type BadgeOwner } from './badge-card';

type BadgeShareContentProps = {
  statuses: BadgeStatus[];
  owner?: BadgeOwner;
  // 프로필을 아직 불러오는 중이면 카드가 완성될 때까지 공유를 막습니다.
  ownerLoading?: boolean;
  // 닫기 버튼의 글자. 축하 창 안에서는 '뒤로'로 씁니다.
  closeLabel?: string;
  onClose: () => void;
};

/** 뱃지 카드와 공유 버튼. 보이는 그대로 이미지로 찍어 공유합니다. 다른 모달 안에도 넣을 수 있습니다. */
export const BadgeShareContent = ({
  statuses,
  owner,
  ownerLoading = false,
  closeLabel = '닫기',
  onClose,
}: BadgeShareContentProps) => {
  // 이미지로 찍을 카드 View를 가리키는 ref입니다.
  const card = useRef<TamaguiElement>(null);
  // useCaptureShare는 ref가 가리키는 화면을 이미지로 찍어 공유 시트로 보냅니다. sharing은 작업 중 표시입니다.
  const { share, sharing } = useCaptureShare();
  // 프로필 사진이 뜨기 전에 찍으면 사진이 빠지므로 준비될 때까지 공유를 막습니다.
  // 사진 주소가 바뀌면 새 사진을 기다리도록, 준비된 주소를 기억해 지금 주소와 비교합니다.
  const avatarUrl = owner?.avatarUrl ?? null;
  const [readyUrl, setReadyUrl] = useState<string | null>(null);
  // ProfileAvatar가 useEffectEvent로 최신 함수를 부르므로 useCallback으로 감싸지 않아도 됩니다.
  const markReady = () => setReadyUrl(avatarUrl);
  // 프로필을 다 불러왔고, 사진이 없거나 지금 사진이 준비됐을 때만 true입니다.
  const avatarReady = !ownerLoading && (!avatarUrl || readyUrl === avatarUrl);
  // 이미지를 만들지 못하면 오류 토스트로 알립니다.
  const onShare = async () => {
    // share는 이미지 공유에 성공하면 true, 이미지를 만들지 못하면 false를 돌려줍니다.
    if (!(await share(card, { dialogTitle: '기념 뱃지 공유' }))) {
      toast.error('뱃지 이미지를 만들지 못했습니다.');
    }
  };
  return (
    <YStack gap={16} alignItems="center">
      {/* ref로 이 카드를 이미지로 찍습니다. onAvatarReady가 불리면 프로필 사진이 준비된 것입니다. */}
      <BadgeCard
        ref={card}
        statuses={statuses}
        owner={owner}
        onAvatarReady={markReady}
        // 카드 아래에 찍히는 날짜는 공유하는 날입니다.
        dateLabel={dayjs().format('YYYY. M. D.')}
      />
      {/* 닫기·공유 버튼을 같은 너비(flex 1씩)로 나란히 둡니다. */}
      <XStack gap={8} width={360} maxWidth="100%">
        <View flex={1}>
          <Button
            testID="badge-share-close"
            variant="outline"
            label={closeLabel}
            onPress={onClose}
          />
        </View>
        <View flex={1}>
          <Button
            testID="badge-share-confirm"
            label="이미지 공유"
            // 이미지를 만들고 공유 창을 여는 동안 진행 표시를 보입니다.
            loading={sharing}
            // 프로필 사진이 준비되기 전에는 눌리지 않습니다.
            disabled={!avatarReady}
            onPress={onShare}
          />
        </View>
      </XStack>
    </YStack>
  );
};

type BadgeShareProps = {
  statuses: BadgeStatus[];
  owner?: BadgeOwner;
  ownerLoading?: boolean;
  visible: boolean;
  onClose: () => void;
};

/** 뱃지 카드를 미리 보여 주는 모달(여권 화면에서 씀). */
export const BadgeShare = ({
  statuses,
  owner,
  ownerLoading,
  visible,
  onClose,
}: BadgeShareProps) => (
  <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
    <View
      flex={1}
      // 뒤 화면이 비치는 반투명 어두운 바탕입니다.
      backgroundColor="rgba(0,0,0,0.6)"
      alignItems="center"
      justifyContent="center"
      padding={16}
      // iOS에서 모달 뒤 화면을 낭독기가 읽지 않게 합니다.
      accessibilityViewIsModal
    >
      {/* 모달 안에서는 같은 내용을 그대로 씁니다. */}
      <BadgeShareContent
        statuses={statuses}
        owner={owner}
        ownerLoading={ownerLoading}
        onClose={onClose}
      />
    </View>
  </Modal>
);
