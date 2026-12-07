import { useEffect, useEffectEvent } from 'react';
import { Image } from 'expo-image';
import { View } from 'tamagui';
import { AppText, webHidden } from '@/shared/ui';

type ProfileAvatarProps = {
  nickname: string;
  uri: string | null;
  size?: number;
  // 사진을 불러왔거나(실패 포함) 사진이 없을 때 부릅니다. 이미지로 찍기 전에 기다릴 때 씁니다.
  onReady?: () => void;
};

/** 프로필 사진. 없으면 닉네임 첫 글자를 보여 줍니다. 옆에 닉네임이 함께 나오므로 장식으로 둡니다. */
export const ProfileAvatar = ({ nickname, uri, size = 64, onReady }: ProfileAvatarProps) => {
  // useEffectEvent(React 19.2)는 "effect 안에서 부르지만 effect를 다시 실행시키지는 않는" 함수를 만듭니다.
  // 부를 때마다 최신 onReady를 읽으므로, 부르는 쪽이 useCallback으로 감싸지 않아도 됩니다.
  const notifyReady = useEffectEvent(() => onReady?.());
  // 사진이 없으면 불러올 것이 없으니 바로 준비됐다고 알립니다. 사진 주소(uri)가 바뀔 때만 다시 확인합니다.
  useEffect(() => {
    if (!uri) notifyReady();
  }, [uri]);
  return (
    <View
      testID="profile-avatar"
      width={size}
      height={size}
      borderRadius={size / 2}
      // 원 밖으로 사진이 넘치지 않게 잘라 냅니다.
      overflow="hidden"
      backgroundColor="brandSoft"
      alignItems="center"
      justifyContent="center"
      // iOS(accessibilityElementsHidden)·Android(importantForAccessibility)·웹(webHidden) 모두 낭독에서 뺍니다.
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      {...webHidden}
    >
      {uri ? (
        <Image
          testID="profile-avatar-image"
          // 서버의 사진 주소는 불러올 때마다 서명(쿼리)이 바뀌므로 경로만으로 캐시해 다시 받지 않습니다.
          source={{ uri, cacheKey: uri.split('?')[0] }}
          style={{ width: size, height: size }}
          contentFit="cover"
          accessibilityLabel=""
          accessibilityIgnoresInvertColors
          // 사진이 뜨거나 실패하면 둘 다 준비된 것으로 알립니다.
          onLoad={onReady}
          onError={onReady}
        />
      ) : (
        <AppText fontSize={size * 0.42} lineHeight={`${size}px`} tone="brand" bold>
          {nickname.slice(0, 1)}
        </AppText>
      )}
    </View>
  );
};
