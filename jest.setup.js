/* global jest */
jest.mock('expo-secure-store', () => ({ getItem: () => 'test-key', setItem: () => undefined }));
jest.mock('react-native-mmkv', () => ({
  createMMKV: () => {
    const map = new Map();
    return {
      getString: (key) => map.get(key),
      set: (key, value) => map.set(key, value),
      remove: (key) => map.delete(key),
    };
  },
}));
// 오류 모니터링은 네이티브 SDK가 없는 Jest에서 부르기만 기록합니다.
jest.mock('@sentry/react-native', () => ({
  init: jest.fn(),
  captureException: jest.fn(),
  wrap: (component) => component,
}));
// 토스트는 네이티브 Worklets(reanimated)를 불러 Jest에서 읽지 못하므로 부르기만 기록합니다. 테스트 파일의 jest.mock이 이것을 덮어씁니다.
jest.mock('sonner-native', () => ({
  toast: { error: jest.fn(), success: jest.fn(), warning: jest.fn() },
  Toaster: () => null,
}));
// 네이티브 Worklets가 없는 Jest에서는 애니메이션 드라이버를 쓰지 않습니다.
jest.mock('@tamagui/animations-reanimated', () => ({ createAnimations: () => undefined }));
// Jest에는 Metro 에셋 등록이 없어, 앱에 든 사진(데모 마스터 프로필 등)은 파일 이름으로 된 주소를 돌려줍니다.
jest.mock('expo-asset', () => ({
  Asset: { fromModule: (source) => ({ uri: `asset:///${String(source)}` }) },
}));
jest.mock('react-native-maps', () => ({
  __esModule: true,
  default: () => null,
  Marker: () => null,
}));
jest.mock('react-native-keyboard-controller', () => ({
  KeyboardAwareScrollView: ({ children }) => children,
  KeyboardStickyView: ({ children }) => children,
  KeyboardProvider: ({ children }) => children,
}));
// 데모 백엔드의 비밀번호 해시와 id는 네이티브 모듈 대신 Node의 crypto로 만듭니다.
jest.mock('expo-crypto', () => {
  const crypto = jest.requireActual('node:crypto');
  return {
    CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
    randomUUID: () => crypto.randomUUID(),
    getRandomBytes: (count) => new Uint8Array(crypto.randomBytes(count)),
    getRandomValues: (array) => crypto.getRandomValues(array),
    digestStringAsync: async (_algorithm, data) =>
      crypto.createHash('sha256').update(data).digest('hex'),
  };
});
