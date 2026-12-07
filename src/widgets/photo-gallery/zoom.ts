// 사진 확대 계산. 화면 코드와 떼어 두어 단위 테스트로 숫자를 확인합니다.

type Size = { width: number; height: number };

/**
 * 화면에 contain(잘리지 않게 맞춤)으로 맞춘 사진이 실제로 차지하는 크기. 사진 크기를 모르면 화면 크기로 봅니다.
 * 세로 화면에 정사각형 사진을 맞추면 위아래가 비므로, 끌 수 있는 범위는 화면이 아니라 이 크기로 셉니다.
 */
export const fittedSize = (photo: Size, viewport: Size): Size => {
  // 제스처 처리(UI 스레드)에서도 부르므로 worklet으로 표시합니다.
  'worklet';
  if (!(photo.width > 0 && photo.height > 0)) return viewport;
  // 가로·세로 중 더 많이 줄여야 하는 쪽 비율을 써야 사진 전체가 화면에 들어갑니다.
  const fit = Math.min(viewport.width / photo.width, viewport.height / photo.height);
  return { width: photo.width * fit, height: photo.height * fit };
};

/** 확대한 사진이 화면 밖으로 나간 만큼만 끌 수 있게 해, 사진 밖의 빈 곳이 보이지 않게 합니다. */
export const clampOffset = (offset: number, fitted: number, viewport: number, zoom: number) => {
  'worklet';
  // 확대한 크기에서 화면 크기를 뺀 나머지의 절반이 한쪽으로 끌 수 있는 최대 거리입니다.
  const limit = Math.max(0, (fitted * zoom - viewport) / 2);
  // -limit ~ limit 사이로 묶습니다.
  return Math.min(limit, Math.max(-limit, offset));
};
