import { useMemo } from 'react';
import { LORE_LABELS } from '@admin/shared/api';
import { formatDate, formatNumber, Link, useDocumentTitle } from '@admin/shared/lib';
import {
  ArticleList,
  ArticleRow,
  ButtonLink,
  ErrorState,
  Loading,
  Marquee,
  Tile,
} from '@admin/shared/ui';
import { useDestinations } from '@admin/entities/destination';
import { useReports } from '@admin/entities/report';
import { useStamps } from '@admin/entities/stamp';
import { Avatar, useUsers } from '@admin/entities/user';
import {
  BarChart,
  dailyCounts,
  overview,
  topCollectors,
  topDestinations,
} from '@admin/features/dashboard-stats';

/** 지표와 추이를 보는 기간(일) */
const DAYS = 30;

/** 대시보드: 인기 여행지 타일을 겹친 첫 화면, 운영 지표 칸, 기간별 추이, 인기 여행지·회원 순위. */
export function DashboardPage() {
  useDocumentTitle('대시보드');
  const users = useUsers();
  const stamps = useStamps();
  const reports = useReports();
  const destinations = useDestinations();
  // 처음 그린 시각으로 고정해, 다시 그려도 기간이 흔들리지 않게 합니다.
  const now = useMemo(() => new Date(), []);

  // 네 목록이 모두 도착했는지. 하나라도 없으면 로딩을 보여 줍니다.
  const ready = users.data && stamps.data && reports.data && destinations.data;
  // 네 목록 중 처음 난 오류 하나만 보여 줍니다.
  const error = users.error ?? stamps.error ?? reports.error ?? destinations.error;
  // 네 목록이 모두 오면 한 번에 계산하고, 목록이 바뀔 때만 다시 계산합니다.
  const stats = useMemo(() => {
    if (!users.data || !stamps.data || !reports.data || !destinations.data) return null;
    return {
      summary: overview(
        {
          users: users.data,
          stamps: stamps.data,
          reports: reports.data,
          destinations: destinations.data,
        },
        DAYS,
        now,
      ),
      // 날짜별 가입자 수(회원 가입일 기준)
      signups: dailyCounts(
        users.data.map((user) => user.createdAt),
        DAYS,
        now,
      ),
      // 날짜별 스탬프 수(인증 시각 기준)
      stampsByDay: dailyCounts(
        stamps.data.map((stamp) => stamp.checkedAt),
        DAYS,
        now,
      ),
      // 스탬프가 많은 여행지 10곳
      top: topDestinations(stamps.data, destinations.data, 10),
      // 스탬프를 많이 모은 회원 5명
      collectors: topCollectors(stamps.data, users.data, 5),
    };
  }, [users.data, stamps.data, reports.data, destinations.data, now]);
  // 첫 화면에 겹쳐 놓을 인기 여행지 4곳
  const collage = stats?.top.slice(0, 4) ?? [];
  // 추이 기간의 첫날(오늘 포함 DAYS일)
  const since = new Date(now.getTime() - (DAYS - 1) * 24 * 60 * 60 * 1000);

  return (
    <>
      {/* 첫 화면입니다. aria-labelledby로 구역 이름을 아래 제목에 잇습니다. */}
      <section className="hero" aria-labelledby="dashboard-title">
        <p className="hero__tagline">「신화와 전설, 역사를 걷는」 여행 앱 신세계의 운영 현황.</p>
        {/* 제목은 눈에 보이지 않지만 스크린 리더와 초점 이동(app.tsx)에 씁니다. */}
        <h1 className="visually-hidden" id="dashboard-title" tabIndex={-1} data-page-title>
          대시보드
        </h1>
        {/* 인기 여행지 타일을 겹친 장식이라 낭독하지 않습니다. */}
        <div className="hero__collage" aria-hidden="true">
          {collage.map((item, index) => (
            <div key={item.destination.id} className={`hero__tile hero__tile--${index + 1}`}>
              <Tile
                // 원어 이름이 있으면 원어를, 없으면 한국어 이름을 타일 글자로 씁니다.
                label={item.destination.originalName || item.destination.name}
                tone={item.destination.realm}
                size="lg"
              />
            </div>
          ))}
        </div>
        {/* 큰 장식 글자라 낭독하지 않습니다. */}
        <p className="hero__display" aria-hidden="true">
          New,
          <br />
          World
          <br />
          Admin.
        </p>
        {/* 원을 따라 글자가 도는 장식(textPath) */}
        <div className="hero__scroll" aria-hidden="true">
          <svg viewBox="0 0 120 120">
            <defs>
              <path id="scroll-circle" d="M60,60 m-46,0 a46,46 0 1,1 92,0 a46,46 0 1,1 -92,0" />
            </defs>
            <circle cx="60" cy="60" r="58" fill="none" stroke="currentColor" strokeWidth="0.6" />
            <text>
              <textPath href="#scroll-circle">SCROLL DOWN · SCROLL DOWN · SCROLL DOWN ·</textPath>
            </text>
          </svg>
        </div>
      </section>

      {/* 오류가 나면 오류를, 아직 오는 중이면 불러오는 중 안내를 보여 줍니다. */}
      {error ? <ErrorState error={error} /> : null}
      {!ready && !error ? <Loading label="지표를 불러오는 중입니다" /> : null}

      {/* 네 목록이 모두 도착한 뒤에만 지표와 순위를 그립니다. */}
      {stats ? (
        <>
          <section className="section overview" aria-labelledby="overview-title">
            <div className="section__label">
              {/* 영문 소제목은 장식이라 낭독하지 않고, 아래 한국어 제목(h2)을 읽습니다. */}
              <p className="section__en" aria-hidden="true">
                Overview
              </p>
              <h2 className="section__ko" id="overview-title">
                운영 지표
              </h2>
            </div>
            {/* 지표 이름(dt)과 숫자(dd)를 짝으로 묶어 낭독기가 '전체 회원 N명'처럼 읽게 합니다. */}
            <dl className="kpis">
              <div className="kpi">
                <dt>전체 회원</dt>
                <dd>
                  {formatNumber(stats.summary.users)}
                  <small>명</small>
                </dd>
              </div>
              <div className="kpi">
                <dt>최근 {DAYS}일 가입</dt>
                <dd>
                  {formatNumber(stats.summary.recentSignups)}
                  <small>명</small>
                </dd>
              </div>
              <div className="kpi">
                <dt>현장 인증 스탬프</dt>
                <dd>
                  {formatNumber(stats.summary.stamps)}
                  <small>개</small>
                </dd>
              </div>
              {/* 처리해야 할 신고는 강조색으로 눈에 띄게 합니다. */}
              <div className="kpi kpi--accent">
                <dt>처리 대기 신고</dt>
                <dd>
                  {formatNumber(stats.summary.openReports)}
                  <small>건</small>
                </dd>
              </div>
            </dl>
            <div className="section__more">
              <ButtonLink to="/reports">신고 처리하러 가기</ButtonLink>
            </div>
          </section>

          {/* 구역 사이를 흐르는 장식 글자 띠입니다. */}
          <Marquee text="SIGNUPS & STAMPS " className="band" />

          <section className="section" aria-labelledby="trend-title">
            <div className="section__label">
              <p className="section__en" aria-hidden="true">
                Trend
              </p>
              <h2 className="section__ko" id="trend-title">
                가입·스탬프 추이
              </h2>
            </div>
            {/* 추이 기간(시작일~오늘)입니다. */}
            <p className="period">
              <span className="period__edge">({formatDate(since.toISOString())}</span>
              <span className="period__line" aria-hidden="true" />
              {/* 가운데 선은 장식이라, 읽을 때는 '부터'로 두 날짜를 잇습니다. */}
              <span className="visually-hidden">부터 </span>
              <span className="period__edge">{formatDate(now.toISOString())})</span>
            </p>
            <div className="charts">
              {/* 날짜별 막대 그래프입니다. 같은 값이 표로도 들어 있습니다. */}
              <BarChart title="가입" unit="명" data={stats.signups} />
              <BarChart title="스탬프" unit="개" data={stats.stampsByDay} />
            </div>
          </section>

          <Marquee text="POPULAR DESTINATIONS " className="band" />

          <section className="section" aria-labelledby="popular-title">
            <div className="section__label">
              <p className="section__en" aria-hidden="true">
                Popular
              </p>
              <h2 className="section__ko" id="popular-title">
                인기 여행지
              </h2>
            </div>
            {/* 순위 행: 순번, 분류, 스탬프 수 */}
            <ArticleList label="스탬프가 많은 여행지 10곳">
              {stats.top.map((item, index) => (
                <ArticleRow
                  key={item.destination.id}
                  thumb={
                    <Tile
                      label={item.destination.originalName || item.destination.name}
                      tone={item.destination.realm}
                      size="sm"
                    />
                  }
                  columns={[
                    {
                      label: 'Rank',
                      // 순위를 두 자리로 채웁니다(01, 02…).
                      value: <span className="rank">{String(index + 1).padStart(2, '0')}</span>,
                    },
                    {
                      label: 'Category',
                      value: (
                        <span className="dot-label">{LORE_LABELS[item.destination.lore]}</span>
                      ),
                    },
                    { label: 'Stamps', value: `${formatNumber(item.count)}개` },
                  ]}
                  title={
                    <Link
                      // id를 주소에 넣을 때 특수문자가 깨지지 않게 인코딩합니다.
                      to={`/destinations/${encodeURIComponent(item.destination.id)}`}
                      className="row__link"
                    >
                      {item.destination.name}
                    </Link>
                  }
                />
              ))}
            </ArticleList>
            <div className="section__more">
              <ButtonLink to="/destinations">여행지 모두 보기</ButtonLink>
            </div>
          </section>

          <Marquee text="TOP EXPLORERS " className="band" />

          <section className="section" aria-labelledby="explorers-title">
            <div className="section__label">
              <p className="section__en" aria-hidden="true">
                Explorers
              </p>
              <h2 className="section__ko" id="explorers-title">
                스탬프를 많이 모은 회원
              </h2>
            </div>
            {/* 회원 순위 행: 순번, 가입일, 스탬프 수 */}
            <ArticleList label="스탬프가 많은 회원 5명">
              {stats.collectors.map((item, index) => (
                <ArticleRow
                  key={item.user.id}
                  thumb={<Avatar user={item.user} size={72} />}
                  columns={[
                    {
                      label: 'Rank',
                      // 순위를 두 자리로 채웁니다(01, 02…).
                      value: <span className="rank">{String(index + 1).padStart(2, '0')}</span>,
                    },
                    { label: 'Joined', value: formatDate(item.user.createdAt) },
                    { label: 'Stamps', value: `${formatNumber(item.count)}개` },
                  ]}
                  title={
                    <Link to={`/users/${encodeURIComponent(item.user.id)}`} className="row__link">
                      {item.user.nickname}
                    </Link>
                  }
                />
              ))}
            </ArticleList>
            <div className="section__more">
              <ButtonLink to="/users">회원 모두 보기</ButtonLink>
            </div>
          </section>
        </>
      ) : null}
    </>
  );
}
