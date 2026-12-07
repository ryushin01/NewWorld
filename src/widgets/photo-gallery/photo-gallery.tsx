// 기록 상세의 사진 목록(가로로 넘김)과 눌렀을 때 열리는 전체 화면 보기(확대·이동)입니다.

import { Image } from 'expo-image';
import { useState } from 'react';
import { AccessibilityInfo, FlatList, Modal, useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
// Reanimated는 애니메이션 값을 UI 스레드에서 바꿔, JS가 바빠도 손가락을 따라 매끄럽게 움직입니다.
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
// worklet(UI 스레드)에서 React Native(JS 스레드)의 함수를 부를 때 씁니다. Reanimated 4에서 runOnJS를 대신합니다.
import { scheduleOnRN } from 'react-native-worklets';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { View } from 'tamagui';
import type { Photo } from '@/shared/api';
import { AppText, Touchable, X } from '@/shared/ui';
import { clampOffset, fittedSize } from './zoom';

/** 확대할 수 있는 최대 배율입니다. */
const MAX_SCALE = 4;
/** 두 번 눌렀을 때 확대되는 배율입니다. */
const DOUBLE_TAP_SCALE = 2.5;

/**
 * 크게 보기의 사진 한 장. 두 손가락으로 벌리거나 두 번 눌러 확대하고, 확대한 채로 끌어 다른 부분을 봅니다.
 * 확대하지 않았을 때는 끌기가 바로 물러나 옆 사진으로 넘기는 목록 스크롤이 그대로 동작합니다.
 * 확대한 동안에는 목록이 넘어가지 않으므로, 다른 사진으로 넘어갈 때는 늘 확대가 풀려 있습니다.
 */
const ZoomableImage = ({
  photo,
  width,
  height,
  label,
  onZoomChange,
}: {
  photo: Photo;
  width: number;
  height: number;
  label: string;
  onZoomChange: (zoomed: boolean) => void;
}) => {
  // useSharedValue는 UI 스레드와 JS 스레드가 함께 보는 값입니다. `.value`로 읽고 씁니다.
  // scale은 지금 배율, saved는 손을 뗐을 때의 배율, x·y는 이동량, startX·Y는 끌기를 시작한 자리입니다.
  const scale = useSharedValue(1);
  const saved = useSharedValue(1);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const startX = useSharedValue(0);
  const startY = useSharedValue(0);

  // 끌 수 있는 범위는 화면이 아니라 화면에 맞춘 사진 크기로 셉니다.
  const fitted = fittedSize(photo, { width, height });
  const clampX = (value: number, zoom: number) => {
    // 'worklet' 표시가 있는 함수는 UI 스레드에서도 실행될 수 있게 따로 옮겨집니다.
    'worklet';
    return clampOffset(value, fitted.width, width, zoom);
  };
  const clampY = (value: number, zoom: number) => {
    'worklet';
    return clampOffset(value, fitted.height, height, zoom);
  };
  const report = (zoom: number) => {
    'worklet';
    // 확대 여부는 React 상태(목록 스크롤을 막을지)라 JS 스레드에서 바꿔야 합니다.
    scheduleOnRN(onZoomChange, zoom > 1);
  };

  const pinch = Gesture.Pinch()
    .onUpdate((event) => {
      // 1배보다 작게, 4배보다 크게는 되지 않게 묶습니다.
      scale.value = Math.max(1, Math.min(saved.value * event.scale, MAX_SCALE));
      // 줄이는 동안에도 범위 안으로 당겨 빈 곳이 보이지 않게 합니다.
      x.value = clampX(x.value, scale.value);
      y.value = clampY(y.value, scale.value);
    })
    .onEnd(() => {
      // 손을 떼면 지금 배율을 다음 동작의 기준 배율로 저장합니다.
      saved.value = scale.value;
      // withTiming은 값을 바로 바꾸지 않고 짧게 움직여 바꿉니다.
      x.value = withTiming(clampX(x.value, scale.value));
      y.value = withTiming(clampY(y.value, scale.value));
      report(scale.value);
    });
  const pan = Gesture.Pan()
    // 끌기를 언제 시작할지 직접 정합니다. 확대한 상태면 시작(activate), 아니면 포기(fail)해 목록 스크롤에 넘깁니다.
    .manualActivation(true)
    .onTouchesMove((_event, state) => {
      if (saved.value > 1) state.activate();
      else state.fail();
    })
    .onStart(() => {
      // 끌기를 시작한 위치를 기억해, 이동량을 거기에 더합니다.
      startX.value = x.value;
      startY.value = y.value;
    })
    .onUpdate((event) => {
      x.value = clampX(startX.value + event.translationX, scale.value);
      y.value = clampY(startY.value + event.translationY, scale.value);
    });
  // 두 번 누르면 확대·원래대로를 오갑니다. 위치도 가운데로 되돌립니다.
  const doubleTap = Gesture.Tap()
    .numberOfTaps(2)
    .onEnd(() => {
      // 이미 확대돼 있으면 1배로, 아니면 2.5배로 갑니다.
      const next = saved.value > 1 ? 1 : DOUBLE_TAP_SCALE;
      scale.value = withTiming(next);
      saved.value = next;
      x.value = withTiming(0);
      y.value = withTiming(0);
      report(next);
    });
  // 공유 값이 바뀔 때마다 UI 스레드에서 스타일을 다시 계산합니다(React가 다시 그리지 않음).
  const animated = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }, { translateY: y.value }, { scale: scale.value }],
  }));
  return (
    // Simultaneous는 세 동작을 동시에 알아보게 합니다(벌리면서 끌기).
    <GestureDetector gesture={Gesture.Simultaneous(pinch, pan, doubleTap)}>
      <Animated.View style={[{ width, height }, animated]}>
        {/* cacheKey를 서명이 바뀌지 않는 경로로 두면, 서명된 주소가 바뀌어도 같은 사진을 다시 받지 않습니다. */}
        <Image
          source={{ uri: photo.url, cacheKey: photo.path }}
          style={{ width, height }}
          // 사진 전체가 보이도록 비율을 유지하며 맞춥니다(목록 썸네일의 cover와 다름).
          contentFit="contain"
          accessibilityLabel={label}
        />
      </Animated.View>
    </GestureDetector>
  );
};

/** 오프라인에서 기기에 저장되지 않은 사진은 빈 칸 대신 안내를 보여 줍니다. */
const GalleryImage = ({
  photo,
  width,
  height,
}: {
  photo: Photo;
  width: number;
  height: number;
}) => {
  // 불러오기에 실패하면 true가 되어 안내 칸으로 바뀝니다.
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <View
        testID="photo-unavailable"
        width={width}
        height={height}
        backgroundColor="surfaceMuted"
        alignItems="center"
        justifyContent="center"
        padding={24}
      >
        <AppText tone="muted" textAlign="center">
          사진을 불러오지 못했습니다. 연결되면 다시 표시됩니다.
        </AppText>
      </View>
    );
  }
  return (
    <Image
      source={{ uri: photo.url, cacheKey: photo.path }}
      style={{ width, height }}
      contentFit="cover"
      transition={150}
      // 감싼 버튼의 이름("… 사진 n, 크게 보기")이 사진을 알리므로 장식으로 둡니다.
      accessibilityLabel=""
      onError={() => setFailed(true)}
    />
  );
};

export const PhotoGallery = ({ photos, label }: { photos: Photo[]; label: string }) => {
  // 화면 크기가 바뀌면(회전 등) 다시 그려지는 훅입니다.
  const { width, height } = useWindowDimensions();
  // 노치·상태 표시줄 높이입니다. 닫기 버튼과 쪽 번호가 가려지지 않게 이만큼 내립니다.
  const { top } = useSafeAreaInsets();
  // 목록의 쪽 번호, 크게 보기의 몇 번째 사진, 크게 보기의 쪽 번호를 따로 둡니다.
  const [page, setPage] = useState(0);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const [viewerPage, setViewerPage] = useState(0);
  // 확대한 동안에는 끌기가 사진을 옮기도록 옆으로 넘기기를 멈춥니다.
  const [zoomed, setZoomed] = useState(false);
  // 목록의 사진 높이는 화면 너비의 72%입니다.
  const pageHeight = Math.round(width * 0.72);
  const openViewer = (index: number) => {
    setViewerPage(index);
    setZoomed(false);
    setViewerIndex(index);
  };
  const closeViewer = () => {
    setViewerIndex(null);
    setZoomed(false);
  };
  // 쪽 번호의 accessibilityLiveRegion은 Android에서만 읽히므로, 직접 넘겼을 때는 iOS에서도 읽어 줍니다.
  const turnPage = (next: number, current: number, update: (page: number) => void) => {
    // 같은 쪽이면 낭독 안내를 다시 하지 않습니다.
    if (next === current) return;
    update(next);
    AccessibilityInfo.announceForAccessibility(`사진 ${next + 1} / ${photos.length}`);
  };

  return (
    <View>
      {/* FlatList는 보이는 항목만 그리는 목록입니다. pagingEnabled는 한 장씩 딱 맞춰 넘깁니다. */}
      <FlatList
        data={photos}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        // FlatList가 항목을 구분하는 열쇠입니다.
        keyExtractor={(photo) => photo.id}
        // 넘기기가 멈춘 위치를 화면 너비로 나눠 몇 번째 쪽인지 구합니다.
        onMomentumScrollEnd={(event) =>
          turnPage(Math.round(event.nativeEvent.contentOffset.x / width), page, setPage)
        }
        // 화면에 보이는 항목마다 불리는 그리기 함수입니다.
        renderItem={({ item, index }) => (
          <Touchable
            testID={`photo-${index}`}
            onPress={() => openViewer(index)}
            accessibilityLabel={`${label} 사진 ${index + 1}, 크게 보기`}
            // 누르는 동안 살짝 흐려져 눌렸음을 보여 줍니다.
            opacity="1 press:0.9"
          >
            <GalleryImage photo={item} width={width} height={pageHeight} />
          </Touchable>
        )}
      />
      {/* 목록 오른쪽 아래에 몇 번째 사진인지 보여 주는 표시입니다. */}
      <View
        position="absolute"
        right={12}
        bottom={12}
        backgroundColor="ink"
        paddingHorizontal={10}
        borderRadius={12}
      >
        <AppText tone="inverse" size="caption" accessibilityLiveRegion="polite">
          {page + 1} / {photos.length}
        </AppText>
      </View>
      <Modal
        visible={viewerIndex !== null}
        animationType="fade"
        onRequestClose={closeViewer}
        presentationStyle="fullScreen"
      >
        {/* Modal은 앱의 뿌리 밖에 그려져, 제스처가 동작하려면 안에 다시 GestureHandlerRootView를 둬야 합니다. */}
        <GestureHandlerRootView style={{ flex: 1, backgroundColor: '#000000' }}>
          <FlatList
            data={photos}
            horizontal
            pagingEnabled
            // 확대 중에는 옆으로 넘어가지 않게 목록 스크롤을 끕니다.
            scrollEnabled={!zoomed}
            // 누른 사진부터 엽니다. getItemLayout으로 각 쪽의 위치를 미리 알려 줘야 바로 그 자리로 갈 수 있습니다.
            initialScrollIndex={viewerIndex ?? 0}
            getItemLayout={(_data, index) => ({ length: width, offset: width * index, index })}
            keyExtractor={(photo) => photo.id}
            onMomentumScrollEnd={(event) =>
              turnPage(
                Math.round(event.nativeEvent.contentOffset.x / width),
                viewerPage,
                setViewerPage,
              )
            }
            renderItem={({ item, index }) => (
              <ZoomableImage
                photo={item}
                width={width}
                height={height}
                label={`${label} 사진 ${index + 1}`}
                onZoomChange={setZoomed}
              />
            )}
          />
          {/* 화면 낭독기와 확대 중에도 몇 번째 사진인지 알 수 있도록 목록과 같은 쪽 번호를 둡니다. */}
          <View
            position="absolute"
            top={top + 18}
            left={16}
            backgroundColor="ink"
            paddingHorizontal={10}
            borderRadius={12}
          >
            <AppText
              testID="photo-viewer-page"
              tone="inverse"
              size="caption"
              accessibilityLiveRegion="polite"
            >
              {viewerPage + 1} / {photos.length}
            </AppText>
          </View>
          <Touchable
            testID="photo-viewer-close"
            position="absolute"
            top={top + 8}
            right={8}
            onPress={closeViewer}
            accessibilityLabel="사진 보기 닫기"
            alignItems="center"
            justifyContent="center"
          >
            {/* 크게 보기는 라이트·다크와 상관없이 검은 바탕이라 흰색을 그대로 씁니다. */}
            <X color="#ffffff" size={26} />
          </Touchable>
        </GestureHandlerRootView>
      </Modal>
    </View>
  );
};
