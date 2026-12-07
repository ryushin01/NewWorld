// 여행지 데이터의 타입입니다. 실존과 환상은 공통 칸을 나누고, 각자에게만 있는 칸을 더합니다.

import type { ImageSource } from 'expo-image';
import type { PlaceKind } from '@/shared/api';

export type DestinationSource = { label: string; url: string };

/** 위키미디어 사진의 저작자 표시(누가, 어떤 라이선스, 원본 주소)입니다. */
export type ImageCredit = { author: string; license: string; url: string };

type DestinationBase = {
  id: string;
  realm: PlaceKind;
  name: string;
  originalName: string;
  // 카드에 쓰는 한 줄 소개
  tagline: string;
  // 목록 필터에 쓰는 묶음. 실존은 대륙, 환상은 전승권입니다.
  group: string;
  location: string;
  era: string;
  latitude: number;
  longitude: number;
  overview: string;
  highlights: string[];
  sources: DestinationSource[];
};

/** `&`(교차 타입)는 두 타입의 칸을 모두 가진 타입을 만듭니다. */
export type RealDestination = DestinationBase & {
  realm: 'real';
  // 역사: 신화·전설이 얽힌 유적 / 사실: 기록과 발굴로만 알려진 유적
  lore: 'history' | 'fact';
  // 역사로 분류한 이유가 된 신화·전설 한 줄
  loreNote?: string;
  bestSeason: string;
  tips: string[];
};

export type FantasyDestination = DestinationBase & {
  realm: 'fantasy';
  // 신화: 신과 창세·낙원·저승의 이야기 / 전설: 영웅, 사라진 도시, 민간 전승, 문학에서 나온 곳
  lore: 'myth' | 'legend';
  // 처음 기록된 문헌이나 전승
  origin: string;
  // 지도 핀이 실제로 무엇을 뜻하는지(실재하지 않는 곳이라 연고지를 가리킴)
  locationNote: string;
  // 이곳으로 떠날 수 있는 원전·작품
  gateways: string[];
};

/**
 * realm 값('real' | 'fantasy')으로 두 모양을 가르는 판별 유니언입니다. `if (d.realm === 'real')` 안에서는
 * TypeScript가 bestSeason 같은 실존 전용 칸을 읽게 해 줍니다.
 */
export type Destination = (RealDestination | FantasyDestination) & {
  image: ImageSource | number;
  imageCredit: ImageCredit;
};
