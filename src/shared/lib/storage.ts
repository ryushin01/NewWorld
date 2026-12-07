// 기기에 문자열을 저장하는 곳입니다. 세션 토큰과 쿼리 캐시가 여기를 거칩니다.

import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { createMMKV } from 'react-native-mmkv';
import { secureRandomBytes } from './random';

const KEY_NAME = 'newworld.mmkv.key';
/** 한 글자가 6비트가 되도록 64자를 씁니다. 64는 256의 약수라 `byte % 64`가 한쪽으로 치우치지 않습니다. */
const KEY_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
/** MMKV 암호 키는 16바이트까지 씁니다. */
const KEY_LENGTH = 16;

/**
 * 새 암호 키(16자 × 6비트 = 96비트). 예전 판이 만든 16진수 키(64비트)는 그대로 읽어 씁니다.
 * Array.from(배열 비슷한 것, 바꾸는 함수)은 Uint8Array를 글자 배열로 바꾸는 데 씁니다.
 */
export const createEncryptionKey = () =>
  Array.from(
    secureRandomBytes(KEY_LENGTH),
    (byte) => KEY_ALPHABET[byte % KEY_ALPHABET.length],
  ).join('');

/** MMKV와 메모리 저장소가 함께 맞추는 최소한의 모양입니다. */
type KeyValueStore = {
  getString: (key: string) => string | undefined;
  set: (key: string, value: string) => void;
  remove: (key: string) => unknown;
};

/** 암호 키 자체는 키체인(iOS)·키스토어(Android)에 두고, 처음이면 만들어 저장합니다. */
const getEncryptionKey = () => {
  const existing = SecureStore.getItem(KEY_NAME);
  if (existing) return existing;
  const created = createEncryptionKey();
  SecureStore.setItem(KEY_NAME, created);
  return created;
};

/** 키체인을 쓸 수 없을 때의 대안. Map에만 두므로 앱을 끄면 사라집니다. */
const createMemoryStore = (): KeyValueStore => {
  const values = new Map<string, string>();
  return {
    getString: (key) => values.get(key),
    set: (key, value) => values.set(key, value),
    remove: (key) => values.delete(key),
  };
};

export const createStore = (): KeyValueStore => {
  try {
    // 웹 데모는 키체인이 없고 가상 데이터만 다루므로 암호화하지 않고 브라우저 저장소(MMKV 웹 구현)에 둡니다.
    if (Platform.OS === 'web') return createMMKV({ id: 'newworld' });
    return createMMKV({ id: 'newworld', encryptionKey: getEncryptionKey() });
    // 키체인을 열지 못해도 앱이 멈추지 않게 합니다. 이때는 암호화하지 않은 채 디스크에 남기지 않고 메모리에만 둡니다.
  } catch (error) {
    console.warn('보안 저장소를 열지 못해 메모리 저장소를 사용합니다.', error);
    return createMemoryStore();
  }
};

/** 모듈을 처음 불러올 때 한 번만 엽니다. */
const store = createStore();

/** Supabase와 TanStack Query 캐시 저장이 바라는 getItem·setItem·removeItem 모양으로 맞춥니다. */
export const storageAdapter = {
  // 없으면 undefined 대신 null을 돌려줘야 하는 약속이라 `?? null`을 붙입니다.
  getItem: (key: string) => store.getString(key) ?? null,
  setItem: (key: string, value: string) => store.set(key, value),
  // MMKV의 remove는 값을 돌려주지만 이 약속은 void라 중괄호로 감싸 아무것도 돌려주지 않습니다.
  removeItem: (key: string) => {
    store.remove(key);
  },
};
