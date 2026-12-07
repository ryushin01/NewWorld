// 화면의 일부(엽서, 뱃지 카드, 여권)를 이미지로 찍어 공유하는 훅입니다.

import * as Sharing from 'expo-sharing';
import { useRef, useState } from 'react';
import { Platform } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import redaxios from 'redaxios';
import { downloadOnWeb } from './web-download';

type CaptureOptions = { dialogTitle: string; format?: 'jpg' | 'png' };
/** captureRef가 받는 인자 타입을 그대로 가져옵니다. 라이브러리 타입이 바뀌어도 여기는 따라갑니다. */
type CaptureTarget = Parameters<typeof captureRef>[0];

/**
 * 웹 데모: 브라우저 공유 창이 이미지 파일을 받으면 그 창을 열고, 아니면 내려받습니다.
 * expo-sharing은 웹에서 주소만 넘겨 찍은 이미지(data URL)를 공유하지 못합니다.
 */
const shareImageOnWeb = async (uri: string, format: 'jpg' | 'png', title: string) => {
  // 찍은 이미지는 data URL이라 바이너리(blob)로 읽습니다. `data: blob`은 data 속성을 blob이라는 이름으로 꺼내는 문법입니다.
  const { data: blob } = await redaxios.get<Blob>(uri, { responseType: 'blob' });
  const file = new File([blob], `newworld.${format}`, {
    type: format === 'jpg' ? 'image/jpeg' : 'image/png',
  });
  // `?.(…)`는 함수가 없으면(지원하지 않는 브라우저) 부르지 않고 undefined를 냅니다.
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title });
      return;
    } catch (error) {
      // 사용자가 공유 창을 닫았으면(AbortError) 그대로 끝냅니다. 찍는 사이 클릭의 유효 시간이 지나 창을 못 열었으면 내려받기로 넘어갑니다.
      if (error instanceof DOMException && error.name === 'AbortError') return;
    }
  }
  downloadOnWeb(file, file.name);
};

/** iOS는 화면 밖 뷰를 찍지 못하므로 보이는 상태에서 부릅니다. 실패하면 false를 돌려줍니다. */
export const useCaptureShare = () => {
  // 찍는 동안 다시 누르면 공유 창이 겹칩니다. state는 다음 렌더에야 바뀌어 연타를 못 막으므로,
  // 바로 바뀌는 ref로 잠급니다.
  const busy = useRef(false);
  // 버튼에 "공유 중" 표시를 하려고 화면용 상태도 따로 둡니다.
  const [sharing, setSharing] = useState(false);

  const share = async (target: CaptureTarget, { dialogTitle, format = 'jpg' }: CaptureOptions) => {
    // 이미 공유 중이면 새로 시작하지 않습니다(실패가 아니므로 true).
    if (busy.current) return true;
    busy.current = true;
    setSharing(true);
    try {
      // 뷰를 이미지 파일로 찍습니다. JPEG는 0.9 품질, PNG는 무손실(1)입니다.
      const uri = await captureRef(target, {
        format,
        quality: format === 'jpg' ? 0.9 : 1,
      });
      if (Platform.OS === 'web') {
        await shareImageOnWeb(uri, format, dialogTitle);
        return true;
      }
      // 기기의 공유 창(메시지, 카카오톡 등)을 엽니다.
      await Sharing.shareAsync(uri, {
        mimeType: format === 'jpg' ? 'image/jpeg' : 'image/png',
        dialogTitle,
      });
      return true;
    } catch {
      return false;
      // 성공·실패와 상관없이 잠금과 표시를 풉니다.
    } finally {
      busy.current = false;
      setSharing(false);
    }
  };

  return { share, sharing };
};
