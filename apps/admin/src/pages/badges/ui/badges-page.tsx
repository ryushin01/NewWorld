import { useState } from 'react';
import type { Badge } from '@admin/shared/api';
import { useDocumentTitle } from '@admin/shared/lib';
import { Button, Empty, ErrorState, Loading, PageHead } from '@admin/shared/ui';
import { useBadges } from '@admin/entities/badge';
import { BadgeEditDialog } from '@admin/features/badge-edit';
import { HiddenToggle } from '@admin/features/toggle-hidden';

/** 기념 뱃지. 이름·설명과 공개 여부만 고치고, 획득 조건은 앱 코드가 계산합니다. */
export function BadgesPage() {
  useDocumentTitle('기념 뱃지');
  const badges = useBadges();
  // 고치는 중인 뱃지. null이면 대화상자가 닫혀 있습니다.
  const [editing, setEditing] = useState<Badge | null>(null);
  return (
    <>
      <PageHead en="Badges" ko="기념 뱃지" />
      <div className="section">
        <p className="section__intro">
          현장 인증 스탬프를 모으면 받는 뱃지입니다. 숨긴 뱃지는 앱의 뱃지 목록에서 빠집니다.
        </p>
        {/* 불러오는 중, 오류, 빈 목록 상태를 차례로 보여 줍니다. */}
        {badges.isPending ? <Loading /> : null}
        {badges.error ? <ErrorState error={badges.error} /> : null}
        {badges.data && !badges.data.length ? <Empty>뱃지가 없습니다.</Empty> : null}
        {/* 뱃지마다 카드 하나입니다. 숨긴 뱃지는 흐리게 하고 '숨김' 태그를 붙입니다. */}
        <ul className="medals" aria-label="뱃지 목록">
          {badges.data?.map((badge) => (
            <li key={badge.id} className={`medal${badge.hidden ? ' medal--hidden' : ''}`}>
              <div
                // 숨긴 뱃지는 회색(muted), 아니면 뱃지 고유 색(tone)입니다.
                className={`medal__disc medal__disc--${badge.hidden ? 'muted' : badge.tone}`}
                aria-hidden="true"
              >
                {/* 이름 첫 글자를 메달 가운데에 둡니다. */}
                <span>{badge.name.slice(0, 1)}</span>
              </div>
              <h2 className="medal__name">
                {badge.name}
                {/* 숨긴 뱃지에는 '숨김' 태그를 붙입니다. */}
                {badge.hidden ? <span className="tag">숨김</span> : null}
              </h2>
              <p className="medal__desc">{badge.description}</p>
              <p className="medal__rule">
                <span className="row__label">Rule</span> {badge.rule}
              </p>
              <div className="medal__actions">
                <Button
                  variant="line"
                  // 같은 '고치기' 버튼이 여러 개라 뱃지 이름을 붙여 구분합니다.
                  aria-label={`${badge.name} 고치기`}
                  // 이 뱃지를 고르면 고치기 대화상자가 열립니다.
                  onClick={() => setEditing(badge)}
                >
                  고치기
                </Button>
                <HiddenToggle kind="badge" id={badge.id} name={badge.name} hidden={badge.hidden} />
              </div>
            </li>
          ))}
        </ul>
      </div>
      {/* onClose에서 editing이 null이 되면 대화상자가 닫힙니다. */}
      <BadgeEditDialog badge={editing} onClose={() => setEditing(null)} />
    </>
  );
}
