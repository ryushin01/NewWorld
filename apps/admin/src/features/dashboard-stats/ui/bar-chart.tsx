import { useId, useState } from 'react';
import { formatNumber } from '@admin/shared/lib';
import type { DailyCount } from '../model/stats';

/** '2026-11-27' → '11.27' */
const short = (day: string) => day.slice(5).replace('-', '.');

/**
 * 한 계열 막대 그래프(범례 없음, 제목이 계열 이름). 막대는 먹색, 가장 최근 날만 붉은색으로 강조합니다.
 * 막대에 마우스를 올리면 값이 보이고, 같은 내용을 표로도 열어 스크린 리더와 키보드로도 읽을 수 있습니다.
 */
export function BarChart({
  title,
  unit,
  data,
}: {
  title: string;
  unit: string;
  data: DailyCount[];
}) {
  // 마우스를 올린 막대의 순서. 없으면 null입니다.
  const [active, setActive] = useState<number | null>(null);
  // 표에 붙일 고유 id. 서버·클라이언트 렌더에서 같은 값이 나옵니다.
  const tableId = useId();
  // 모두 0이어도 0으로 나누지 않도록 최댓값은 1 이상입니다.
  const max = Math.max(1, ...data.map((item) => item.count));
  const total = data.reduce((sum, item) => sum + item.count, 0);
  // viewBox 좌표계의 크기. 실제 화면 크기는 CSS가 정하고 SVG가 비율대로 늘어납니다.
  const width = 600;
  const height = 180;
  const gap = 2;
  // 막대 하나의 너비(칸 너비에서 사이 간격을 뺀 값)
  const bar = width / data.length - gap;
  // 마우스가 올라간 막대의 데이터입니다(없으면 null).
  const current = active === null ? null : data[active];

  return (
    <figure className="chart">
      <figcaption className="chart__caption">
        <span className="chart__title">{title}</span>
        <span className="chart__total">
          {formatNumber(total)}
          <small>{unit}</small>
        </span>
      </figcaption>
      {/* 마우스로 보는 값. 같은 값은 표에 있어 낭독하지 않습니다. */}
      <p className="chart__readout" aria-hidden="true">
        {current
          ? `${short(current.day)} · ${formatNumber(current.count)}${unit}`
          : `최근 ${data.length}일`}
      </p>
      {/* 그림 전체를 이미지 하나로 보고(role="img") 합계를 읽어 줍니다. */}
      <svg
        className="chart__svg"
        viewBox={`0 0 ${width} ${height + 20}`}
        role="img"
        aria-label={`${title}, 최근 ${data.length}일 합계 ${total}${unit}. 아래 표에서 날짜별 값을 볼 수 있습니다.`}
      >
        {/* 막대 아래의 가로 기준선 */}
        <line x1="0" x2={width} y1={height} y2={height} className="chart__axis" />
        {data.map((item, index) => {
          // 값이 있는 날은 아주 작아도 3 이상으로 그려 보이게 합니다.
          const h = Math.max(item.count ? 3 : 0, (item.count / max) * (height - 8));
          // 막대의 왼쪽 위치(칸 너비 × 순서)
          const x = index * (bar + gap);
          // 가장 최근 날이면 붉은색으로 강조합니다.
          const last = index === data.length - 1;
          return (
            <g
              key={item.day}
              // 막대에 마우스가 들어오면 값을 위쪽에 보여 주고, 나가면 지웁니다.
              onMouseEnter={() => setActive(index)}
              onMouseLeave={() => setActive(null)}
            >
              {/* 막대보다 넓은 투명 영역으로 마우스를 받습니다. */}
              <rect x={x} y={0} width={bar + gap} height={height} fill="transparent" />
              {/* 위 모서리를 조금 둥글게 한 막대(q는 곡선 명령) */}
              <path
                className={`chart__bar${last ? ' chart__bar--accent' : ''}${active === index ? ' is-active' : ''}`}
                d={`M${x},${height} v${-Math.max(0, h - 2)} q0,-2 2,-2 h${Math.max(0, bar - 4)} q2,0 2,2 v${Math.max(0, h - 2)} z`}
              />
            </g>
          );
        })}
        {/* 첫날과 마지막 날만 아래에 적습니다. */}
        <text x="0" y={height + 16} className="chart__tick">
          {short(data[0]?.day ?? '')}
        </text>
        <text x={width} y={height + 16} textAnchor="end" className="chart__tick">
          {short(data[data.length - 1]?.day ?? '')}
        </text>
      </svg>
      {/* details는 닫혀 있으면 표를 숨기고, summary를 키보드로 눌러 열 수 있습니다. */}
      <details className="chart__table">
        <summary>{title} 표로 보기</summary>
        <table id={tableId}>
          {/* 화면에는 숨기고 낭독기에만 표의 제목을 알립니다. */}
          <caption className="visually-hidden">{title} 날짜별 값</caption>
          <thead>
            <tr>
              {/* scope: 열 머리글임을 알려, 낭독기가 셀마다 머리글을 함께 읽습니다. */}
              <th scope="col">날짜</th>
              <th scope="col">{unit === '명' ? '인원' : '개수'}</th>
            </tr>
          </thead>
          <tbody>
            {data.map((item) => (
              <tr key={item.day}>
                {/* 행 머리글(날짜)과 값이 짝으로 읽힙니다. */}
                <th scope="row">{item.day}</th>
                <td>{formatNumber(item.count)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
