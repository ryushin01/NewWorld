// 기록 사진 고르기. 이미 저장한 사진(kept)과 이번에 더한 사진(added)을 함께 보여 주고 지울 수 있습니다.

import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import * as ImagePicker from 'expo-image-picker';
import { Alert, ScrollView } from 'react-native';
import { View, XStack, YStack } from 'tamagui';
import type { LocalPhoto, Photo } from '@/shared/api';
import { MAX_PHOTOS_PER_RECORD } from '@/shared/config';
import { AppIcon, AppText, Touchable, Camera, ImagePlus, X } from '@/shared/ui';

type PhotoPickerProps = {
  kept: Photo[];
  added: LocalPhoto[];
  onChangeKept: (next: Photo[]) => void;
  onChangeAdded: (next: LocalPhoto[]) => void;
};

/** 미리보기 정사각형 한 변(px)입니다. */
const SIZE = 88;

/** 선택기가 주는 값에서 쓰는 칸만 남깁니다. */
const toLocal = (assets: ImagePicker.ImagePickerAsset[]): LocalPhoto[] =>
  assets.map(({ uri, width, height, assetId }) => ({ uri, width, height, assetId }));

/** 선택기는 고를 때마다 사진을 새 파일로 복사해 주소가 달라지므로, 보관함 ID가 있으면 그것으로 비교합니다. */
const isSamePhoto = (a: LocalPhoto, b: LocalPhoto) =>
  a.assetId && b.assetId ? a.assetId === b.assetId : a.uri === b.uri;

/** 사진은 합쳐서 MAX_PHOTOS_PER_RECORD장까지입니다. 저장 전에는 서버에 올리지 않고 기기 사진 주소만 들고 있습니다. */
export const PhotoPicker = ({ kept, added, onChangeKept, onChangeAdded }: PhotoPickerProps) => {
  // 이미 저장한 사진과 새로 더한 사진을 합쳐 센 값으로 남은 장수를 계산합니다.
  const count = kept.length + added.length;
  const remaining = MAX_PHOTOS_PER_RECORD - count;

  const pickFromLibrary = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      // 사진만 고르게 하고 동영상은 제외합니다.
      mediaTypes: ['images'],
      // 한 번에 여러 장을 고를 수 있습니다.
      allowsMultipleSelection: true,
      // 남은 칸만큼만 고를 수 있게 합니다. orderedSelection은 고른 순서를 지킵니다.
      selectionLimit: remaining,
      orderedSelection: true,
      // 1은 선택기에서 화질을 낮추지 않는다는 뜻입니다.
      quality: 1,
    });
    // 선택 창을 닫았으면 아무것도 바꾸지 않습니다.
    if (result.canceled) return;
    // 같은 사진을 다시 고르면 한 번만 첨부합니다.
    const fresh = toLocal(result.assets).filter(
      (photo) => !added.some((item) => isSamePhoto(item, photo)),
    );
    // 남은 장수를 넘는 사진은 잘라 냅니다.
    onChangeAdded([...added, ...fresh].slice(0, MAX_PHOTOS_PER_RECORD - kept.length));
  };

  const takePhoto = async () => {
    // 카메라 권한을 요청합니다(이미 정했으면 창 없이 결과만 돌려줍니다).
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    // 카메라는 허용을 받아야 열 수 있어, 거절하면 설정에서 바꾸도록 안내합니다.
    if (!permission.granted) {
      Alert.alert('카메라 권한 필요', '설정에서 카메라 권한을 허용해 주세요.');
      return;
    }
    // 촬영 결과도 보관함과 같은 모양이라 toLocal로 바꿔 씁니다.
    const result = await ImagePicker.launchCameraAsync({ quality: 1 });
    // 촬영을 마친 사진을 목록 끝에 더합니다.
    if (!result.canceled) onChangeAdded([...added, ...toLocal(result.assets)]);
  };

  return (
    <YStack gap={8}>
      <AppText size="caption" tone="muted" bold>
        사진 ({count}/{MAX_PHOTOS_PER_RECORD})
      </AppText>
      {/* 사진이 많아도 옆으로 밀어 볼 수 있는 가로 스크롤입니다. */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 8 }}
      >
        <XStack gap={8}>
          {/* 장수 한도에 이르면 추가 버튼을 숨깁니다. */}
          {remaining > 0 ? (
            <>
              <AddTile
                testID="photo-add-library"
                label="보관함에서 추가"
                onPress={pickFromLibrary}
                icon={<AppIcon icon={ImagePlus} size={24} color="ink" strokeWidth={1.75} />}
              />
              <AddTile
                testID="photo-add-camera"
                label="촬영"
                onPress={takePhoto}
                icon={<AppIcon icon={Camera} size={24} color="ink" strokeWidth={1.75} />}
              />
            </>
          ) : null}
          {/* 이미 저장한 사진입니다. 삭제하면 kept 목록에서만 빠집니다. */}
          {kept.map((photo, index) => (
            <Thumb
              key={photo.id}
              uri={photo.url}
              // 서명 URL이 바뀌어도 같은 사진으로 보고 캐시를 다시 씁니다.
              cacheKey={photo.path}
              // 화면 낭독기용 사진 번호는 1부터 셉니다.
              index={index + 1}
              onRemove={() => onChangeKept(kept.filter((item) => item.id !== photo.id))}
            />
          ))}
          {/* 이번에 새로 고른 사진입니다. 기기 안 주소로 미리 보여 줍니다. */}
          {added.map((photo, index) => (
            <Thumb
              key={photo.uri}
              uri={photo.uri}
              // 저장된 사진 뒤로 이어서 번호를 매깁니다.
              index={kept.length + index + 1}
              onRemove={() => onChangeAdded(added.filter((item) => item.uri !== photo.uri))}
            />
          ))}
        </XStack>
      </ScrollView>
    </YStack>
  );
};

/** 사진 추가 버튼 칸(보관함·촬영). */
const AddTile = ({
  label,
  onPress,
  icon,
  testID,
}: {
  label: string;
  onPress: () => void;
  icon: ReactNode;
  testID: string;
}) => (
  <Touchable
    testID={testID}
    onPress={onPress}
    // 아이콘과 작은 글자뿐이라 이름을 따로 줍니다.
    accessibilityLabel={label}
    width={SIZE}
    height={SIZE}
    borderRadius={6}
    borderWidth={1}
    borderColor="line"
    alignItems="center"
    justifyContent="center"
    gap={4}
  >
    {icon}
    <AppText size="caption" tone="muted" fontSize={11} textAlign="center">
      {label}
    </AppText>
  </Touchable>
);

/** 사진 미리보기와 오른쪽 위의 삭제 버튼입니다. cacheKey는 서명 URL이 바뀌어도 같은 사진으로 캐시하려고 저장 경로를 씁니다. */
const Thumb = ({
  uri,
  cacheKey,
  index,
  onRemove,
}: {
  uri: string;
  cacheKey?: string;
  index: number;
  onRemove: () => void;
}) => (
  <View width={SIZE} height={SIZE} borderRadius={6} overflow="hidden">
    <Image
      source={{ uri, cacheKey }}
      style={{ width: SIZE, height: SIZE }}
      // 정사각형을 꽉 채우고 넘치는 부분은 잘라 냅니다.
      contentFit="cover"
      accessibilityLabel={`첨부한 사진 ${index}`}
    />
    <Touchable
      onPress={onRemove}
      // 몇 번째 사진을 지우는지 이름으로 알려 줍니다.
      accessibilityLabel={`사진 ${index} 삭제`}
      // 사진 오른쪽 위에 삭제 버튼을 겹쳐 놓습니다.
      position="absolute"
      top={0}
      right={0}
      alignItems="center"
      justifyContent="center"
    >
      <View
        backgroundColor="ink"
        borderRadius={12}
        width={24}
        height={24}
        alignItems="center"
        justifyContent="center"
      >
        <AppIcon icon={X} size={14} color="surface" />
      </View>
    </Touchable>
  </View>
);
