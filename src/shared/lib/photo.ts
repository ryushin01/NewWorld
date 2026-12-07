// 기록 사진을 줄여 저장하는 기기(iOS·Android)용 구현입니다. 웹은 같은 이름의 photo.web.ts가 대신 쓰입니다
// (Metro 번들러가 플랫폼별 확장자 `.web.ts`를 먼저 고릅니다).

import * as Crypto from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import type { LocalPhoto } from '../api/types';

/** 긴 변을 이 픽셀까지 줄입니다. 화면에서 보기엔 충분하고 업로드 용량은 크게 줄어듭니다. */
const MAX_EDGE = 1920;

const UNREADABLE = /could not load the image|cannot create image data/i;
/** instanceof Error로 진짜 Error 객체인지 확인한 뒤 메시지를 봅니다. */
const isUnreadablePhoto = (error: unknown) =>
  error instanceof Error && UNREADABLE.test(error.message);

const discard = (file: File) => {
  try {
    if (file.exists) file.delete();
    // catch 뒤에 (error)를 쓰지 않는 문법입니다. 오류 내용이 필요 없을 때 씁니다.
  } catch {
    // 지우지 못해도 OS가 캐시를 비울 때 지워지므로 저장은 그대로 진행합니다.
  }
};

export const compressPhoto = async (photo: LocalPhoto, maxEdge = MAX_EDGE) => {
  // `photos.map(compressPhoto)`처럼 넘기면 map이 배열 순서 번호(0, 1, 2…)를 둘째 인자로 넣어 0이 될 수 있습니다.
  // NaN도 함께 막으려고 `maxEdge <= 0` 대신 `!(maxEdge > 0)`으로 씁니다.
  if (!(maxEdge > 0)) throw new RangeError(`maxEdge must be positive: ${maxEdge}`);
  // 불러올 때부터 작게 읽어 원본 크기의 비트맵을 메모리에 올리지 않습니다. 사진이 더 작으면 원래 크기 그대로입니다.
  const context = ImageManipulator.manipulate(photo.uri, { maxWidth: maxEdge, maxHeight: maxEdge });
  // Awaited<ReturnType<…>>는 "그 함수가 돌려주는 Promise가 풀린 값의 타입"을 뜻합니다. 아래 finally에서 놓으려고 바깥에 둡니다.
  let rendered: Awaited<ReturnType<typeof context.renderAsync>> | undefined;
  const saved = await context
    .renderAsync()
    .then((image) => {
      rendered = image;
      // JPEG 품질 0.8로 저장합니다. 이 과정에서 위치 정보(EXIF)도 빠집니다.
      return image.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });
    })
    // 읽거나 JPEG로 만들 수 없는 사진(예: 손상된 파일)은 위치 정보가 남은 원본을 그대로 올리지 않고 다른 사진을 고르게 합니다.
    // 파일 쓰기 실패 같은 다른 오류는 사진을 바꿔도 해결되지 않으므로 그대로 던집니다.
    .catch((error: unknown) => {
      // `{ cause: error }`로 원래 오류를 붙여 두면 디버깅할 때 원인을 따라갈 수 있습니다.
      if (isUnreadablePhoto(error)) throw new Error('Unsupported photo format', { cause: error });
      throw error;
    })
    // 성공·실패와 상관없이 네이티브 이미지를 바로 놓습니다. GC를 기다리면 여러 장을 연달아 줄일 때 메모리가 쌓입니다.
    .finally(() => {
      rendered?.release();
      context.release();
    });
  // 줄인 사진을 바이트로 읽은 뒤 캐시 파일은 지웁니다. 남기면 저장한 사진만큼 앱 용량이 계속 늘어납니다.
  const output = new File(saved.uri);
  try {
    const bytes = await output.arrayBuffer();
    return { bytes, width: saved.width, height: saved.height };
  } finally {
    discard(output);
  }
};

/** 업로드를 기다리는 사진을 두는 폴더. 문서 폴더(Paths.document)는 OS가 마음대로 지우지 않습니다. */
const outboxDir = () => new Directory(Paths.document, 'outbox-photos');

const newStoredFile = () => {
  const directory = outboxDir();
  // intermediates: 중간 폴더도 만듦, idempotent: 이미 있어도 오류 없이 넘어감.
  directory.create({ intermediates: true, idempotent: true });
  // 겹치지 않는 파일 이름을 만듭니다.
  const name = `${Crypto.randomUUID()}.jpg`;
  return { name, file: new File(directory, name) };
};

export const photoStore = {
  async save(uri: string) {
    const { name, file } = newStoredFile();
    // 고른 사진이 있는 임시 폴더는 OS가 비울 수 있어 우리 폴더로 복사합니다.
    await new File(uri).copy(file);
    return name;
  },
  async write(bytes: ArrayBuffer) {
    const { name, file } = newStoredFile();
    await file.write(bytes);
    return name;
  },
  // 경로 대신 이름을 저장했다가 쓸 때 주소를 만듭니다. iOS는 앱을 업데이트하면 컨테이너 경로가 바뀝니다.
  uriOf: (name: string) => new File(outboxDir(), name).uri,
  remove(name: string) {
    const file = new File(outboxDir(), name);
    if (file.exists) file.delete();
  },
};
