// 웹 데모용 사진 처리입니다. 웹에는 expo-file-system의 파일 폴더가 없어, 같은 이름으로 같은 모양을 내보내되
// 줄인 사진을 data URL(글자로 된 이미지)로 바꿔 브라우저 저장소에 둡니다.

import * as Crypto from 'expo-crypto';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import redaxios from 'redaxios';
import type { LocalPhoto } from '../api/types';

const MAX_EDGE = 1920;
/** localStorage 열쇠 앞에 붙여 다른 값과 섞이지 않게 합니다. */
const KEY_PREFIX = 'newworld.photo.';

/** redaxios는 axios와 같은 사용법의 아주 작은 fetch 도우미입니다. data·blob 주소도 읽을 수 있습니다. */
const toBytes = async (uri: string) =>
  (await redaxios.get<ArrayBuffer>(uri, { responseType: 'arrayBuffer' })).data;
const toBlob = async (uri: string) =>
  (await redaxios.get<Blob>(uri, { responseType: 'blob' })).data;

/** 사진을 긴 변 maxEdge 이하로 줄여 JPEG로 저장한 뒤 바이트와 크기를 돌려줍니다(photo.ts와 같은 모양). */
export const compressPhoto = async (photo: LocalPhoto, maxEdge = MAX_EDGE) => {
  // photo.ts와 같은 이유(map의 순서 번호, NaN)로 막습니다.
  if (!(maxEdge > 0)) throw new RangeError(`maxEdge must be positive: ${maxEdge}`);
  // 긴 변이 maxEdge를 넘지 않게 비율을 유지해 줄입니다.
  const context = ImageManipulator.manipulate(photo.uri, { maxWidth: maxEdge, maxHeight: maxEdge });
  let rendered: Awaited<ReturnType<typeof context.renderAsync>> | undefined;
  try {
    // 웹에서는 브라우저 캔버스로 다시 그리므로 위치 정보(EXIF)도 빠집니다.
    rendered = await context.renderAsync();
    // 품질 0.8의 JPEG로 저장하고 결과(주소·크기)를 받습니다.
    const saved = await rendered.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });
    // 저장된 주소에서 바이트를 읽어 서버 모드와 같은 모양으로 돌려줍니다.
    return { bytes: await toBytes(saved.uri), width: saved.width, height: saved.height };
  } catch (error) {
    // 브라우저가 그리지 못하는 형식(예: HEIC)은 photo.ts와 같은 오류로 알려 다른 사진을 고르게 합니다.
    throw new Error('Unsupported photo format', { cause: error });
  } finally {
    // 줄이는 데 쓴 이미지 자원을 놓아 메모리가 남지 않게 합니다.
    rendered?.release();
    context.release();
  }
};

/** 저장소가 가득 차도 이번 방문 동안은 보이도록 메모리에도 둡니다. */
const memory = new Map<string, string>();

/** FileReader는 콜백 방식이라 new Promise로 감싸 await할 수 있게 만듭니다. */
const toDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    // 결과가 문자열(data URL)인지 확인한 뒤 넘깁니다. 타입 단언(as string) 없이 실제로 검사합니다.
    reader.onload = () =>
      typeof reader.result === 'string'
        ? resolve(reader.result)
        : reject(new Error('Unexpected FileReader result'));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

const keep = async (blob: Blob) => {
  // 무작위 이름이라 사진끼리 겹치지 않습니다.
  const name = `${Crypto.randomUUID()}.jpg`;
  // 글자(data URL)로 바꿔야 localStorage에 넣을 수 있습니다.
  const url = await toDataUrl(blob);
  memory.set(name, url);
  try {
    localStorage.setItem(KEY_PREFIX + name, url);
  } catch {
    // 저장소 한도(보통 5MB)를 넘으면 새로고침 전까지만 보입니다.
  }
  return name;
};

/** photo.ts의 photoStore와 같은 이름·모양이라 부르는 쪽 코드는 플랫폼을 몰라도 됩니다. */
export const photoStore = {
  async save(uri: string) {
    // 사진 주소(blob·data URL)를 Blob으로 읽어 저장합니다.
    return keep(await toBlob(uri));
  },
  async write(bytes: ArrayBuffer) {
    // 바이트를 JPEG Blob으로 감싸 같은 저장 경로(keep)로 보냅니다.
    return keep(new Blob([bytes], { type: 'image/jpeg' }));
  },
  // 메모리 → 브라우저 저장소 순서로 찾고, 둘 다 없으면 빈 주소입니다.
  uriOf: (name: string) => memory.get(name) ?? localStorage.getItem(KEY_PREFIX + name) ?? '',
  remove(name: string) {
    memory.delete(name);
    localStorage.removeItem(KEY_PREFIX + name);
  },
};
