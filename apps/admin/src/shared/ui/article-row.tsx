import type { ReactNode } from 'react';

export type RowColumn = { label: string; value: ReactNode; wide?: boolean };

/**
 * 목록의 한 행: 왼쪽 썸네일, 오른쪽 위 가는 선과 회색 영문 머리글(CATEGORY·DATE·TITLE).
 * 제목 링크가 행 전체를 덮어 어디를 눌러도 상세로 가고, 버튼은 그 위에 둡니다(CSS).
 */
export function ArticleRow({
  thumb,
  columns,
  title,
  actions,
  muted = false,
}: {
  thumb?: ReactNode;
  columns: RowColumn[];
  title: ReactNode;
  actions?: ReactNode;
  muted?: boolean;
}) {
  return (
    // muted는 숨김 항목처럼 흐리게 보일 행, 썸네일이 없으면 plain 모양입니다.
    <li className={`row${muted ? ' row--muted' : ''}${thumb ? '' : ' row--plain'}`}>
      {/* 썸네일이 있을 때만 그립니다. */}
      {thumb ? <div className="row__thumb">{thumb}</div> : null}
      <div className="row__content">
        {/* 머리글과 값의 짝이라 설명 목록(dl·dt·dd)으로 씁니다. */}
        <dl className="row__columns">
          {columns.map((column) => (
            <div
              key={column.label}
              className={`row__column${column.wide ? ' row__column--wide' : ''}`}
            >
              <dt className="row__label">{column.label}</dt>
              <dd className="row__value">{column.value}</dd>
            </div>
          ))}
        </dl>
        <div className="row__title">{title}</div>
        {/* 버튼 모음이 있을 때만 그립니다. 제목 링크가 행 전체를 덮으므로 CSS로 링크 위에 올립니다. */}
        {actions ? <div className="row__actions">{actions}</div> : null}
      </div>
    </li>
  );
}

export function ArticleList({ label, children }: { label: string; children: ReactNode }) {
  return (
    // 목록에 이름을 붙여 스크린 리더가 어떤 목록인지 알려 줍니다.
    <ul className="rows" aria-label={label}>
      {children}
    </ul>
  );
}
