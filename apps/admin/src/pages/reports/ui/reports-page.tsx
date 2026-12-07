import { useMemo, useState } from 'react';
import {
  REPORT_STATUS_LABELS,
  REPORT_TARGET_LABELS,
  reportStatusSchema,
  type Report,
  type ReportStatus,
} from '@admin/shared/api';
import { formatDateTime, formatNumber, Link, useDocumentTitle } from '@admin/shared/lib';
import {
  ArticleList,
  ArticleRow,
  Button,
  Empty,
  ErrorState,
  Loading,
  PageHead,
} from '@admin/shared/ui';
import { useReports } from '@admin/entities/report';
import { Avatar, useUsers } from '@admin/entities/user';
import { HandleReportDialog } from '@admin/features/handle-report';

/** 닉네임·프로필 사진 신고. 처리 대기부터 보여 줍니다. */
export function ReportsPage() {
  useDocumentTitle('신고 처리');
  const reports = useReports();
  const users = useUsers();
  // 보고 있는 처리 상태 필터입니다. 처음에는 처리 대기(open)입니다.
  const [status, setStatus] = useState<ReportStatus | 'all'>('open');
  // 처리하려고 고른 신고. null이면 대화상자가 닫혀 있습니다.
  const [handling, setHandling] = useState<Report | null>(null);
  // 신고에는 회원 id만 있어, 닉네임·사진은 회원 목록에서 찾습니다.
  const userOf = (id: string) => users.data?.find((user) => user.id === id);
  // 고른 상태의 신고만 남깁니다. 목록이나 상태가 바뀔 때만 다시 거릅니다.
  const list = useMemo(
    () => (reports.data ?? []).filter((report) => status === 'all' || report.status === status),
    [reports.data, status],
  );
  // 상태별 신고 수(버튼 옆 숫자)
  const countOf = (value: ReportStatus | 'all') =>
    (reports.data ?? []).filter((report) => value === 'all' || report.status === value).length;

  return (
    <>
      <PageHead en="Reports" ko="신고 처리" />
      <div className="section">
        {/* 상태 거르기 버튼 묶음. aria-pressed로 지금 고른 버튼을 알립니다. */}
        <div className="segmented" role="group" aria-label="처리 상태로 거르기">
          {/* 상태 값 전부에 '전체'를 더해 버튼을 만듭니다. */}
          {[...reportStatusSchema.options, 'all' as const].map((value) => (
            <button
              key={value}
              // 눌러도 폼을 제출하지 않도록 type을 명시합니다.
              type="button"
              className="segmented__item"
              // 켜진 필터 버튼을 낭독기에 '눌림'으로 알립니다.
              aria-pressed={status === value}
              onClick={() => setStatus(value)}
            >
              {value === 'all' ? '전체' : REPORT_STATUS_LABELS[value]}{' '}
              <span className="segmented__count">{countOf(value)}</span>
            </button>
          ))}
        </div>
        {/* role="status": 거른 건수가 바뀌면 낭독기가 조용히 읽어 줍니다. */}
        <p className="result-count" role="status">
          {reports.data ? `${formatNumber(list.length)}건` : ''}
        </p>
        {/* 불러오는 중, 오류, 빈 목록 상태를 차례로 보여 줍니다. */}
        {reports.isPending ? <Loading /> : null}
        {reports.error ? <ErrorState error={reports.error} /> : null}
        {reports.data && !list.length ? <Empty>해당하는 신고가 없습니다.</Empty> : null}
        <ArticleList label="신고 목록">
          {list.map((report) => {
            // 신고 대상 회원과 신고한 회원
            const target = userOf(report.targetId);
            const reporter = userOf(report.reporterId);
            // 대상 회원이 탈퇴했으면 이름 대신 '탈퇴한 회원'으로 보여 줍니다.
            const name = target?.nickname ?? '탈퇴한 회원';
            return (
              <ArticleRow
                key={report.id}
                // 처리를 마친 신고는 흐리게 보입니다.
                muted={report.status !== 'open'}
                // 탈퇴한 회원이면 사진 자리를 비웁니다.
                thumb={target ? <Avatar user={target} size={72} /> : undefined}
                columns={[
                  {
                    label: 'Status',
                    value: (
                      <span
                        // 처리 대기는 강조 점으로 표시합니다.
                        className={`dot-label${report.status === 'open' ? ' dot-label--alert' : ''}`}
                      >
                        {REPORT_STATUS_LABELS[report.status]}
                      </span>
                    ),
                  },
                  { label: 'Target', value: REPORT_TARGET_LABELS[report.target] },
                  { label: 'Date', value: formatDateTime(report.createdAt) },
                ]}
                title={
                  <>
                    <Link
                      // id를 인코딩해 대상 회원 상세 주소를 만듭니다.
                      to={`/users/${encodeURIComponent(report.targetId)}`}
                      className="row__link"
                    >
                      {name}
                    </Link>
                    <p className="row__sub">
                      {report.reason}{' '}
                      <span className="row__by">
                        — 신고한 회원 {reporter?.nickname ?? '알 수 없음'}
                      </span>
                    </p>
                    {/* 처리 메모가 있을 때만 보여 줍니다. */}
                    {report.resolutionNote ? (
                      <p className="row__sub row__note">처리 메모: {report.resolutionNote}</p>
                    ) : null}
                  </>
                }
                // 처리 대기인 신고에만 처리 버튼을 둡니다.
                actions={
                  report.status === 'open' ? (
                    <Button
                      variant="line"
                      className="row__action"
                      // 행마다 같은 '처리하기' 버튼이 있어 대상 이름과 항목을 붙여 구분합니다.
                      aria-label={`${name}의 ${REPORT_TARGET_LABELS[report.target]} 신고 처리하기`}
                      // 이 신고를 고르면 처리 대화상자가 열립니다.
                      onClick={() => setHandling(report)}
                    >
                      처리하기
                    </Button>
                  ) : undefined
                }
              />
            );
          })}
        </ArticleList>
      </div>
      <HandleReportDialog
        report={handling}
        // 고른 신고의 대상 회원 정보를 대화상자에 넘깁니다.
        target={handling ? userOf(handling.targetId) : undefined}
        onClose={() => setHandling(null)}
      />
    </>
  );
}
