// 여행지 설명의 출처 링크를 만드는 도우미입니다.

import type { DestinationSource } from './types';

/** 제목에 한글·공백이 있어도 주소가 깨지지 않게 encodeURIComponent로 인코딩합니다. */
export const namu = (title: string): DestinationSource => ({
  label: `나무위키: ${title}`,
  url: `https://namu.wiki/w/${encodeURIComponent(title)}`,
});

/** 위키백과 주소는 공백 대신 밑줄을 씁니다. */
export const wikipedia = (title: string): DestinationSource => ({
  label: `Wikipedia: ${title}`,
  url: `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replaceAll(' ', '_'))}`,
});
