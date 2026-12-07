// 체크리스트 항목을 묶고, 만들고, 복사하고, 요약하는 순수 함수들입니다. 화면·저장과 떼어 두어 테스트하기 쉽습니다.

import type { ChecklistItem } from '@/shared/api';
import { CHECKLIST_CATEGORIES, DEFAULT_CHECKLIST, FANTASY_CHECKLIST } from './defaults';

export type ChecklistSection = { category: string; items: ChecklistItem[] };

/** 기본 분류 순서를 지키고, 그 밖의 분류는 뒤에 붙입니다. 빈 분류는 뺍니다. */
export const groupChecklist = (items: ChecklistItem[]): ChecklistSection[] => {
  // 읽기 전용(as const) 배열을 고칠 수 있는 string[]로 복사해 includes에 아무 글자나 넘길 수 있게 합니다.
  const known: string[] = [...CHECKLIST_CATEGORIES];
  // Set으로 겹치는 분류 이름을 없앤 뒤 펼침 연산자(...)로 다시 배열로 만듭니다.
  const others = [...new Set(items.map((item) => item.category))].filter(
    (category) => !known.includes(category),
  );
  return [...known, ...others]
    .map((category) => ({
      category,
      items: items.filter((item) => item.category === category),
    }))
    .filter((section) => section.items.length > 0);
};

/** 목록 이름을 따로 정하지 않았을 때 쓰는 이름입니다. */
export const DEFAULT_LIST_NAME = '기본';

/** 분류별 제목 표를 id·순서가 붙은 항목 목록으로 펼칩니다. */
const buildItems = (
  source: typeof DEFAULT_CHECKLIST,
  newId: () => string,
  listName: string,
): ChecklistItem[] =>
  source
    // flatMap은 map한 결과(배열의 배열)를 한 겹 펼쳐 줍니다. 분류별 제목들이 항목 하나의 목록이 됩니다.
    .flatMap(({ category, titles }) =>
      titles.map((title) => ({ id: newId(), title, category, checked: false, listName })),
    )
    // 펼친 뒤의 순서 번호를 position으로 붙입니다. `{ ...item, position }`은 item을 복사하고 position을 더한 새 객체입니다.
    .map((item, position) => ({ ...item, position }));

/** newId를 바깥에서 받아, 앱은 UUID를, 테스트는 예측 가능한 id를 넣을 수 있습니다. */
export const buildDefaultItems = (newId: () => string, listName = DEFAULT_LIST_NAME) =>
  buildItems(DEFAULT_CHECKLIST, newId, listName);

export const buildFantasyItems = (newId: () => string, listName = DEFAULT_LIST_NAME) =>
  buildItems(FANTASY_CHECKLIST, newId, listName);

/** 처음 만든 순서대로 목록 이름을 돌려줍니다. Set은 넣은 순서를 기억합니다. */
export const listNames = (items: ChecklistItem[]) => [
  ...new Set(items.map((item) => item.listName)),
];

/** 다음 여행을 위해 항목만 새 목록으로 복사합니다. 체크는 지우고 id·순서는 새로 붙입니다. */
export const copyList = (
  items: ChecklistItem[],
  listName: string,
  newId: () => string,
): ChecklistItem[] => {
  // 복사본의 순서는 기존 마지막 번호 뒤에서 이어 붙입니다.
  const start = nextPosition(items);
  return items.map((item, index) => ({
    ...item,
    id: newId(),
    listName,
    checked: false,
    position: start + index,
  }));
};

/** 목록이 하나면 진행률을, 여럿이면 목록 개수를 보여 줍니다. 항목이 없으면 undefined(아무것도 표시하지 않음)입니다. */
export const summarizeChecklist = (items: ChecklistItem[]) => {
  if (items.length === 0) return undefined;
  const names = listNames(items);
  if (names.length > 1) return `목록 ${names.length}개`;
  return `${items.length}개 중 ${items.filter((item) => item.checked).length}개 챙김`;
};

/** reduce로 가장 큰 position을 찾고 1을 더합니다. 시작값 -1이라 빈 목록이면 0이 됩니다. */
export const nextPosition = (items: ChecklistItem[]) =>
  items.reduce((max, item) => Math.max(max, item.position), -1) + 1;
