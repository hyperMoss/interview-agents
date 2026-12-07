import { Badge } from '@astryxdesign/core/Badge';
import { averageRadarScore, type CareerMatchRadarData } from './career-match-radar';

const center = { x: 160, y: 145 };
const radius = 81;
const angles = Array.from({ length: 5 }, (_, index) => index * 2 * Math.PI / 5 - Math.PI / 2);
const levels = [20, 40, 60, 80, 100];
const labelPositions = [
  { x: 160, y: 26 }, { x: 262, y: 99 }, { x: 228, y: 238 }, { x: 92, y: 238 }, { x: 58, y: 99 },
];

function point(angle: number, distance: number) {
  return {
    x: Number((center.x + distance * Math.cos(angle)).toFixed(2)),
    y: Number((center.y + distance * Math.sin(angle)).toFixed(2)),
  };
}

function termList(label: string, terms: string[]) {
  if (!terms.length) return null;
  return <div className="career-radar-terms">
    <strong>{label}</strong>
    <ul aria-label={label}>
      {terms.slice(0, 8).map(term => <li key={term}>{term}</li>)}
      {terms.length > 8 ? <li>等 {terms.length} 项</li> : null}
    </ul>
  </div>;
}

export function CareerMatchRadarChart({ data, postingTitle }: { data: CareerMatchRadarData; postingTitle: string }) {
  const average = averageRadarScore(data);
  const badgeLabel = average === null
    ? '待绑定简历或开启 AI'
    : data.source === 'ai_match'
      ? `模型参考 ${average}%`
      : `词项参考 ${average}%`;
  const axisText = data.dimensions.map(axis => `${axis.label} ${axis.score === null ? '未提供' : `${axis.score}%`}`);
  const markers = angles.map((angle, index) => {
    const axis = data.dimensions[index]!;
    return { axis, ...point(angle, axis.score === null ? 9 : radius * axis.score / 100) };
  });
  const availablePoints = markers.filter(({ axis }) => axis.score !== null).map(({ x, y }) => `${x},${y}`).join(' ');
  const availableCount = data.dimensions.filter(axis => axis.score !== null).length;
  return <section className="career-radar" aria-label="简历匹配度雷达图">
    <div className="career-radar-body">
      <svg className="career-radar-chart" viewBox="0 0 320 280" role="img" aria-label={`${postingTitle} 简历匹配度雷达图：${axisText.join('，')}`}>
        {levels.map(level => <polygon key={level} className="career-radar-grid" points={angles.map(angle => {
          const vertex = point(angle, radius * level / 100);
          return `${vertex.x},${vertex.y}`;
        }).join(' ')} />)}
        {angles.map(angle => {
          const end = point(angle, radius);
          return <line key={angle} className="career-radar-grid" x1={center.x} y1={center.y} x2={end.x} y2={end.y} />;
        })}
        {availableCount >= 3 ? <polygon className="career-radar-area" points={availablePoints} /> : null}
        {availableCount === 2 ? <polyline className="career-radar-line" points={availablePoints} /> : null}
        {levels.map(level => <text className="career-radar-tick" key={level} x={center.x + 5} y={center.y - radius * level / 100 + 3}>{level}%</text>)}
        {markers.map(({ axis, x, y }) => <circle className="career-radar-dot" key={axis.key} data-status={axis.status} cx={x} cy={y} r={axis.score === null ? 3 : 4} />)}
        {labelPositions.map(({ x, y }, index) => {
          const axis = data.dimensions[index]!;
          return <text className="career-radar-label" key={axis.key} x={x} y={y} textAnchor="middle">
            {axis.label}
            <tspan className="career-radar-value" x={x} dy={16}>{axis.score === null ? '未提供' : `${axis.score}%`}</tspan>
          </text>;
        })}
      </svg>
      <div className="career-radar-data">
        <header className="career-radar-source">
          <strong>{data.sourceLabel}</strong>
          <Badge variant={average === null ? 'neutral' : 'blue'} label={badgeLabel} />
        </header>
        {data.gateWarnings.length ? <div className="career-radar-gates" role="note" aria-label="投递门禁提示">
          <strong>投递门禁提示：</strong>
          <span>{data.gateWarnings.join('；')}</span>
        </div> : null}
        <ol className="career-radar-axes" aria-label="五维匹配明细">
          {data.dimensions.map(axis => <li key={axis.key} data-status={axis.status}>
            <div className="career-radar-axis-heading">
              <strong>{axis.label}</strong>
              <span>{axis.score === null ? '未提供' : `${axis.score}%`} · {axis.summary}</span>
            </div>
            {axis.score === null ? <div className="career-radar-track" aria-hidden="true" />
              : <progress className="career-radar-track" aria-label={axis.label} max={100} value={axis.score} />}
            <p>{axis.detail}</p>
          </li>)}
        </ol>
        {termList(data.source === 'ai_match' ? '已有简历证据' : '命中词项', data.matchedTerms)}
        {termList(data.source === 'ai_match' ? '待补能力' : '未命中词项', data.missingTerms)}
        <p className="career-muted career-radar-disclaimer">{data.disclaimer}</p>
      </div>
    </div>
  </section>;
}
