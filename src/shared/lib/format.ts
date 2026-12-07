// 날짜·금액·좌표를 화면에 보여 줄 글자로 바꾸는 도우미입니다.

import dayjs from 'dayjs';
// 한국어 요일 이름(월, 화…)을 불러옵니다. 값을 가져오지 않고 실행만 하는 import입니다.
import 'dayjs/locale/ko';

dayjs.locale('ko');

/** '2026. 11. 16. (월)'. dd는 짧은 요일 이름입니다. */
export const formatDate = (iso: string) => dayjs(iso).format('YYYY. M. D. (dd)');
/** 요일 없이 기기 시간대의 날짜만. 인증·뱃지 날짜에 씁니다. */
export const formatDay = (iso: string) => dayjs(iso).format('YYYY. M. D.');
/** A는 오전·오후, h:mm은 12시간제 시각입니다. */
export const formatDateTime = (iso: string) => dayjs(iso).format('YYYY. M. D. (dd) A h:mm');
export const formatPrice = (price: number) => `${price.toLocaleString('ko-KR')}원`;
/** 소수 다섯 자리는 약 1m 정밀도입니다. */
export const formatCoordinate = (latitude: number, longitude: number) =>
  `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;

/** 입력한 숫자 문자열을 숫자로 바꿉니다. 비었거나 숫자가 아니면 null입니다. */
export const parseOptionalNumber = (value: string): number | null => {
  // '12,000'처럼 쉼표를 넣어 쳐도 읽히게 쉼표를 모두 지웁니다(replaceAll).
  const trimmed = value.replaceAll(',', '').trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  // Number.isFinite는 NaN과 Infinity를 함께 걸러 냅니다.
  return Number.isFinite(parsed) ? parsed : null;
};
