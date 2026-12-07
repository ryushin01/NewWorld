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

const SIZE = 88;

/** 선택기가 주는 값에서 쓰는 칸만 남깁니다. */
const toLocal = (assets: ImagePicker.ImagePickerAsset[]): LocalPhoto[] =>
  assets.map(({ uri, width, height, assetId }) => ({ uri, width, height, assetId }));

/** 선택기는 고를 때마다 사진을 새 파일로 복사해 주소가 달라지므로, 보관함 ID가 있으면 그것으로 비교합니다. */
const isSamePhoto = (a: LocalPhoto, b: LocalPhoto) =>
  a.assetId && b.assetId ? a.assetId === b.assetId : a.uri === b.uri;

export const PhotoPicker = ({ kept, added, onChangeKept, onChangeAdded }: PhotoPickerProps) => {
  const count = kept.length + added.length;
  const remaining = MAX_PHOTOS_PER_RECORD - count;

  const pickFromLibrary = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      // 남은 칸만큼만 고를 수 있게 합니다. orderedSelection은 고른 순서를 지킵니다.
      selectionLimit: remaining,
      orderedSelection: true,
      quality: 1,
    });
    if (result.canceled) return;
    // 같은 사진을 다시 고르면 한 번만 첨부합니다.
    const fresh = toLocal(result.assets).filter(
      (photo) => !added.some((item) => isSamePhoto(item, photo)),
    );
    onChangeAdded([...added, ...fresh].slice(0, MAX_PHOTOS_PER_RECORD - kept.length));
  };

  const takePhoto = async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('카메라 권한 필요', '설정에서 카메라 권한을 허용해 주세요.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({ quality: 1 });
    if (!result.canceled) onChangeAdded([...added, ...toLocal(result.assets)]);
  };

  return (
    <YStack gap={8}>
      <AppText size="caption" tone="muted" bold>
        사진 ({count}/{MAX_PHOTOS_PER_RECORD})
      </AppText>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 8 }}
      >
        <XStack gap={8}>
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
          {kept.map((photo, index) => (
            <Thumb
              key={photo.id}
              uri={photo.url}
              cacheKey={photo.path}
              index={index + 1}
              onRemove={() => onChangeKept(kept.filter((item) => item.id !== photo.id))}
            />
          ))}
          {added.map((photo, index) => (
            <Thumb
              key={photo.uri}
              uri={photo.uri}
              index={kept.length + index + 1}
              onRemove={() => onChangeAdded(added.filter((item) => item.uri !== photo.uri))}
            />
          ))}
        </XStack>
      </ScrollView>
    </YStack>
  );
};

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
      contentFit="cover"
      accessibilityLabel={`첨부한 사진 ${index}`}
    />
    <Touchable
      onPress={onRemove}
      // 몇 번째 사진을 지우는지 이름으로 알려 줍니다.
      accessibilityLabel={`사진 ${index} 삭제`}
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
