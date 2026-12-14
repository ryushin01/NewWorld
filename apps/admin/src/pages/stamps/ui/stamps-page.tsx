import { useMemo, useState } from 'react';
import type { Stamp } from '@admin/shared/api';
import {
  downloadCsv,
  formatDateTime,
  formatNumber,
  Link,
  useDocumentTitle,
} from '@admin/shared/lib';
import {
  ArticleList,
  ArticleRow,
  Button,
  Empty,
  ErrorState,
  Loading,
  PageHead,
  useAnnounce,
} from '@admin/shared/ui';
import { useDestinations } from '@admin/entities/destination';
import { useStamps } from '@admin/entities/stamp';
import { useUsers } from '@admin/entities/user';
import { RevokeStampDialog } from '@admin/features/revoke-stamp';

/** 한 번에 보여 주는 스탬프 수. '더 보기'를 누를 때마다 이만큼 늘립니다. */
const PAGE = 30;
// 인증 방식(위치·데모)의 화면 글자입니다.
const METHOD_LABELS: Record<Stamp['method'], string> = { gps: '위치 인증', demo: '데모 인증' };

/** 현장 인증 스탬프 목록. 부정 인증으로 보이는 스탬프를 취소합니다. */
export function StampsPage() {
  useDocumentTitle('현장 인증 스탬프');
  const stamps = useStamps();
  const users = useUsers();
  const destinations = useDestinations();
  const [keyword, setKeyword] = useState('');
  const announce = useAnnounce();
  // 지금 화면에 보여 주는 스탬프 개수(더 보기를 누르면 늘어납니다).
  const [limit, setLimit] = useState(PAGE);
  // 취소하려고 고른 스탬프. null이면 확인 대화상자가 닫혀 있습니다.
  const [target, setTarget] = useState<Stamp | null>(null);

  // id → 이름 조회표. 행마다 전체 목록을 찾지 않게 한 번만 만듭니다.
  const userNames = useMemo(
    () => new Map((users.data ?? []).map((user) => [user.id, user.nickname])),
    [users.data],
  );
  const placeNames = useMemo(
    () => new Map((destinations.data ?? []).map((item) => [item.id, item.name])),
    [destinations.data],
  );
  // 회원 id를 닉네임으로 바꿉니다. 탈퇴해 목록에 없으면 '탈퇴한 회원'입니다.
  const userName = (id: string) => userNames.get(id) ?? '탈퇴한 회원';
  // 스탬프에는 여행지 id만 있어 이름은 여행지 목록에서 찾고, 없으면 id를 보여 줍니다.
  const placeName = (id: string) => placeNames.get(id) ?? id;
  // 회원 닉네임이나 여행지 이름으로 찾습니다.
  const list = useMemo(() => {
    const term = keyword.trim().toLowerCase();
    return (stamps.data ?? []).filter((stamp) => {
      // 검색어가 없으면 모두 남깁니다.
      if (!term) return true;
      const user = userNames.get(stamp.userId) ?? '';
      const place = placeNames.get(stamp.destinationId) ?? stamp.destinationId;
      // 회원 닉네임이나 여행지 이름 중 하나만 맞아도 남깁니다.
      return user.toLowerCase().includes(term) || place.toLowerCase().includes(term);
    });
  }, [stamps.data, userNames, placeNames, keyword]);
  // 검색 결과 전체('더 보기'로 아직 안 보인 것까지)를 CSV로 내려받습니다.
  const exportCsv = () => {
    downloadCsv(
      'newworld-stamps.csv',
      ['인증 시각', '회원', '여행지', '인증 방식', '거리(km)'],
      list.map((stamp) => [
        formatDateTime(stamp.checkedAt),
        userName(stamp.userId),
        placeName(stamp.destinationId),
        METHOD_LABELS[stamp.method],
        stamp.distanceKm.toFixed(2),
      ]),
    );
    announce(`스탬프 ${formatNumber(list.length)}개를 CSV로 내려받았습니다.`);
  };

  return (
    <>
      <PageHead en="Stamps" ko="현장 인증 스탬프" />
      <div className="section">
        {/* role="search": 검색 영역임을 알립니다. */}
        <div className="filters" role="search" aria-label="스탬프 검색">
          <div className="filters__field filters__field--grow">
            <label htmlFor="stamp-search">회원·여행지 검색</label>
            <input
              id="stamp-search"
              className="input"
              type="search"
              value={keyword}
              // 검색어가 바뀌면 처음 30개부터 다시 보여 줍니다.
              onChange={(event) => {
                setKeyword(event.target.value);
                setLimit(PAGE);
              }}
            />
          </div>
          <Button variant="line" onClick={exportCsv} disabled={!list.length}>
            CSV 내려받기
          </Button>
        </div>
        <p className="result-count" role="status">
          {stamps.data ? `${formatNumber(list.length)}개` : ''}
        </p>
        {/* 불러오는 중, 오류, 빈 목록 상태를 차례로 보여 줍니다. */}
        {stamps.isPending ? <Loading /> : null}
        {stamps.error ? <ErrorState error={stamps.error} /> : null}
        {stamps.data && !list.length ? <Empty>스탬프가 없습니다.</Empty> : null}
        <ArticleList label="스탬프 목록">
          {/* 앞의 limit개만 그립니다(더 보기로 늘림). */}
          {list.slice(0, limit).map((stamp) => (
            <ArticleRow
              key={stamp.id}
              // 행에 나란히 보이는 칸: 인증 시각, 회원(상세 링크), 인증 방식과 거리
              columns={[
                { label: 'Date', value: formatDateTime(stamp.checkedAt) },
                {
                  label: 'Member',
                  value: (
                    <Link to={`/users/${encodeURIComponent(stamp.userId)}`} className="text-link">
                      {userName(stamp.userId)}
                    </Link>
                  ),
                },
                {
                  label: 'Method',
                  // 거리는 소수점 둘째 자리까지 보여 줍니다.
                  value: `${METHOD_LABELS[stamp.method]} · ${stamp.distanceKm.toFixed(2)}km`,
                },
              ]}
              title={
                <Link
                  to={`/destinations/${encodeURIComponent(stamp.destinationId)}`}
                  className="row__link"
                >
                  {placeName(stamp.destinationId)}
                </Link>
              }
              actions={
                <Button
                  variant="line"
                  className="row__action"
                  // 행마다 같은 '취소' 버튼이 있어 회원·여행지 이름을 붙여 구분합니다.
                  aria-label={`${userName(stamp.userId)}의 ${placeName(stamp.destinationId)} 스탬프 취소`}
                  // 이 스탬프를 고르면 취소 확인 대화상자가 열립니다.
                  onClick={() => setTarget(stamp)}
                >
                  취소
                </Button>
              }
            />
          ))}
        </ArticleList>
        {/* 아직 못 보여 준 스탬프가 남았을 때만 '더 보기'를 둡니다. */}
        {list.length > limit ? (
          <div className="section__more">
            <Button onClick={() => setLimit(limit + PAGE)}>스탬프 더 보기</Button>
          </div>
        ) : null}
      </div>
      <RevokeStampDialog
        stamp={target}
        // 대화상자 문장에 들어갈 '회원의 여행지' 이름입니다.
        label={target ? `${userName(target.userId)}의 ${placeName(target.destinationId)}` : ''}
        onClose={() => setTarget(null)}
      />
    </>
  );
}
