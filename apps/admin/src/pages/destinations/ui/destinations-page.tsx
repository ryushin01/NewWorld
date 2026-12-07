import { useMemo, useState } from 'react';
import {
  LORE_LABELS,
  loreSchema,
  REALM_LABELS,
  realmSchema,
  type Lore,
  type Realm,
} from '@admin/shared/api';
import { formatDate, formatNumber, Link, useDocumentTitle } from '@admin/shared/lib';
import {
  ArticleList,
  ArticleRow,
  ButtonLink,
  Empty,
  ErrorState,
  Loading,
  PageHead,
  Tile,
} from '@admin/shared/ui';
import {
  EMPTY_FILTER,
  filterDestinations,
  useDestinations,
  type DestinationFilter,
} from '@admin/entities/destination';
import { HiddenToggle } from '@admin/features/toggle-hidden';

const VISIBILITY_LABELS: Record<DestinationFilter['visibility'], string> = {
  all: '전체',
  visible: '공개',
  hidden: '숨김',
};
/** select에서 받은 글자가 공개 필터 값인지 확인하는 타입 가드(as 단언 대신 씀) */
const isVisibility = (value: string): value is DestinationFilter['visibility'] =>
  value in VISIBILITY_LABELS;

/** 여행지 목록: 검색과 필터를 한 줄에 두고 행 목록으로 보여 줍니다. */
export function DestinationsPage() {
  useDocumentTitle('여행지');
  const destinations = useDestinations();
  const [filter, setFilter] = useState<DestinationFilter>(EMPTY_FILTER);
  // 목록이나 필터가 바뀔 때만 다시 거릅니다.
  const list = useMemo(
    () => filterDestinations(destinations.data ?? [], filter),
    [destinations.data, filter],
  );

  return (
    <>
      <PageHead en="Destinations" ko="여행지">
        <ButtonLink to="/destinations/new">여행지 추가</ButtonLink>
      </PageHead>
      <div className="section">
        {/* role="search": 검색 영역이라고 알려, 스크린 리더의 영역 이동으로 바로 올 수 있게 합니다. */}
        <div className="filters" role="search" aria-label="여행지 검색과 필터">
          <div className="filters__field filters__field--grow">
            <label htmlFor="destination-search">검색</label>
            <input
              id="destination-search"
              className="input"
              type="search"
              placeholder="이름, 원어, 지역, 묶음"
              value={filter.keyword}
              onChange={(event) => setFilter({ ...filter, keyword: event.target.value })}
            />
          </div>
          <div className="filters__field">
            <label htmlFor="destination-realm">세계</label>
            <select
              id="destination-realm"
              className="input"
              value={filter.realm}
              // 세계를 바꾸면 분류 필터는 전체로 되돌립니다(다른 세계의 분류가 남지 않게).
              onChange={(event) => {
                const realm = realmSchema.safeParse(event.target.value);
                setFilter({ ...filter, realm: realm.success ? realm.data : 'all', lore: 'all' });
              }}
            >
              <option value="all">전체</option>
              {realmSchema.options.map((realm: Realm) => (
                <option key={realm} value={realm}>
                  {REALM_LABELS[realm]}
                </option>
              ))}
            </select>
          </div>
          <div className="filters__field">
            <label htmlFor="destination-lore">분류</label>
            <select
              id="destination-lore"
              className="input"
              value={filter.lore}
              onChange={(event) => {
                const lore = loreSchema.safeParse(event.target.value);
                setFilter({ ...filter, lore: lore.success ? lore.data : 'all' });
              }}
            >
              <option value="all">전체</option>
              {loreSchema.options.map((lore: Lore) => (
                <option key={lore} value={lore}>
                  {LORE_LABELS[lore]}
                </option>
              ))}
            </select>
          </div>
          <div className="filters__field">
            <label htmlFor="destination-visibility">공개</label>
            <select
              id="destination-visibility"
              className="input"
              value={filter.visibility}
              onChange={(event) => {
                const value = event.target.value;
                if (isVisibility(value)) setFilter({ ...filter, visibility: value });
              }}
            >
              {Object.entries(VISIBILITY_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>
        {/* 거른 결과 수가 바뀌면 화면 전환 없이 읽어 줍니다. */}
        <p className="result-count" role="status">
          {destinations.data
            ? `${formatNumber(list.length)}곳 / 전체 ${formatNumber(destinations.data.length)}곳`
            : ''}
        </p>
        {destinations.isPending ? <Loading /> : null}
        {destinations.error ? <ErrorState error={destinations.error} /> : null}
        {destinations.data && !list.length ? <Empty>조건에 맞는 여행지가 없습니다.</Empty> : null}
        <ArticleList label="여행지 목록">
          {list.map((item) => (
            <ArticleRow
              key={item.id}
              muted={item.hidden}
              thumb={
                <Tile
                  label={item.originalName || item.name}
                  tone={item.hidden ? 'muted' : item.realm}
                />
              }
              columns={[
                {
                  label: 'Category',
                  value: (
                    <span className={`dot-label dot-label--${item.realm}`}>
                      {REALM_LABELS[item.realm]} · {LORE_LABELS[item.lore]}
                    </span>
                  ),
                },
                { label: 'Region', value: item.group },
                { label: 'Updated', value: formatDate(item.updatedAt) },
              ]}
              title={
                <>
                  <Link to={`/destinations/${encodeURIComponent(item.id)}`} className="row__link">
                    {item.name}
                    {item.hidden ? <span className="tag">숨김</span> : null}
                  </Link>
                  <p className="row__sub">{item.tagline}</p>
                </>
              }
              actions={
                <HiddenToggle
                  kind="destination"
                  id={item.id}
                  name={item.name}
                  hidden={item.hidden}
                />
              }
            />
          ))}
        </ArticleList>
      </div>
    </>
  );
}
