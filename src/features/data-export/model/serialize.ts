// 내보낼 파일의 내용을 만드는 순수 함수입니다(파일 쓰기·공유와 떼어 두어 테스트하기 쉬움).

import type { CheckIn, ChecklistItem, Place, Trip, TripRecord } from '@/shared/api';

/** CSV 칸 하나를 안전한 글자로 바꿉니다. */
const csvCell = (value: string | number | null) => {
  const text = value === null ? '' : String(value);
  // 스프레드시트가 =, +, -, @로 시작하는 칸을 수식으로 실행하지 않도록 앞에 작은따옴표를 붙입니다(CSV 주입 방지).
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  // 쉼표·따옴표·줄바꿈이 든 칸은 큰따옴표로 감싸고, 안의 큰따옴표는 두 번 써서 나타냅니다(CSV 규칙).
  return /[",\n\r]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
};

/** [열 이름, 기록에서 값을 꺼내는 함수] 목록. 열을 더하거나 순서를 바꾸려면 여기만 고칩니다. */
const COLUMNS: [string, (record: TripRecord) => string | number | null][] = [
  ['날짜', (r) => r.visitedAt],
  // 분류 값(real·fantasy)을 한글로 바꿔 적습니다.
  ['분류', (r) => (r.placeKind === 'real' ? '실존' : '환상')],
  ['장소', (r) => r.placeName],
  ['제목', (r) => r.title],
  ['인원', (r) => r.partySize],
  // 여러 명은 ' / '로 이어 한 칸에 넣습니다.
  ['동행', (r) => r.members.join(' / ')],
  ['별점', (r) => r.rating],
  ['날씨', (r) => r.weather],
  ['기온', (r) => r.temperature],
  ['교통', (r) => r.transport],
  ['숙소', (r) => r.lodging],
  ['비용', (r) => r.cost],
  ['통화', (r) => r.currency],
  ['인상 깊은 곳', (r) => r.highlights],
  ['들어간 길', (r) => r.gateway],
  ['만난 존재', (r) => r.encounters],
  ['가져온 것', (r) => r.souvenir],
  // 사진 파일은 담지 않고 장수만 적습니다.
  ['사진 수', (r) => r.photos.length],
  ['메모', (r) => r.memo],
];

/**
 * 첫 줄은 열 이름, 다음 줄부터 기록 하나씩. 줄바꿈은 엑셀이 기대하는 \r\n입니다.
 * 맨 앞의 보이지 않는 글자(BOM, U+FEFF)는 엑셀이 UTF-8로 읽어 한글이 깨지지 않게 합니다.
 */
export const recordsToCsv = (records: TripRecord[]) =>
  `﻿${[
    // 첫 줄은 열 이름입니다.
    COLUMNS.map(([name]) => name).join(','),
    // `[, read]`는 배열의 첫째 값은 건너뛰고 둘째 값만 꺼내는 구조 분해입니다.
    ...records.map((record) => COLUMNS.map(([, read]) => csvCell(read(record))).join(',')),
  ].join('\r\n')}`;

/** 앱 데이터 전체를 다시 불러올 수 있는 JSON 백업입니다. version은 나중에 형식이 바뀔 때를 위한 표시입니다. */
export const toBackupJson = (
  places: Place[],
  records: TripRecord[],
  checklist: ChecklistItem[],
  exportedAt: string,
  trips: Trip[] = [],
  checkins: CheckIn[] = [],
) =>
  JSON.stringify(
    {
      // 다른 앱의 파일과 구분하는 표식입니다.
      app: 'newworld',
      version: 1,
      exportedAt,
      places,
      records: records.map((record) => ({
        ...record,
        // 사진의 서명 URL은 만료되고 내용 유출 위험이 있어 빼고, 저장 경로와 크기만 남깁니다.
        photos: record.photos.map(({ path, width, height }) => ({ path, width, height })),
      })),
      checklist,
      trips,
      // 계정을 지우면 현장 인증 스탬프도 사라지므로 백업에 함께 넣습니다.
      checkins,
    },
    // JSON.stringify의 셋째 인자 2는 사람이 읽기 좋게 두 칸 들여쓰기합니다.
    null,
    2,
  );
