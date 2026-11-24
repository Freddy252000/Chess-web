import { useState } from 'react';
import type { Series } from './types';

/** responsive SVG line/area chart with hover tooltip */
export function LineChart({ data, height = 200, suffix = '%', max = 100 }: { data: Series; height?: number; suffix?: string; max?: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 600, H = height, PX = 34, PY = 16;
  const n = data.values.length;
  if (!n) return <div className="muted">No data yet.</div>;
  const top = Math.max(max, ...data.values);
  const x = (i: number) => PX + (n === 1 ? (W - 2 * PX) / 2 : (i * (W - 2 * PX)) / (n - 1));
  const y = (v: number) => H - PY - 18 - (v / top) * (H - 2 * PY - 18);
  const pts = data.values.map((v, i) => `${x(i)},${y(v)}`).join(' ');
  const base = y(0);
  const area = `M${x(0)},${base} ${data.values.map((v, i) => `L${x(i)},${y(v)}`).join(' ')} L${x(n - 1)},${base}Z`;
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Line chart" onMouseLeave={() => setHover(null)}>
      {[0, 25, 50, 75, 100].map(g => (
        <g key={g}>
          <line x1={PX} x2={W - PX + 10} y1={y((g / 100) * top)} y2={y((g / 100) * top)} className="gridline" />
          <text x={PX - 8} y={y((g / 100) * top) + 4} textAnchor="end" className="axis">{Math.round((g / 100) * top)}</text>
        </g>
      ))}
      <path d={area} className="area" />
      <polyline points={pts} className="line" />
      {data.values.map((v, i) => (
        <g key={i} onMouseEnter={() => setHover(i)}>
          <rect x={x(i) - (W / n) / 2} y={0} width={W / n} height={H} fill="transparent" />
          <circle cx={x(i)} cy={y(v)} r={hover === i ? 5 : 3} className="dot" />
          <text x={x(i)} y={H - 6} textAnchor="middle" className="axis">{data.labels[i]}</text>
        </g>
      ))}
      {hover !== null && (
        <g transform={`translate(${Math.min(Math.max(x(hover), 40), W - 40)}, ${Math.max(y(data.values[hover]) - 14, 14)})`}>
          <rect x={-30} y={-18} width={60} height={22} rx={6} className="tip" />
          <text y={-3} textAnchor="middle" className="tip-text">{data.values[hover]}{suffix}</text>
        </g>
      )}
    </svg>
  );
}

/** vertical bars, one per label */
export function BarChart({ data, height = 200, suffix = '%', max = 100 }: { data: Series; height?: number; suffix?: string; max?: number }) {
  const W = 600, H = height, PX = 30, PB = 22;
  const n = data.values.length;
  if (!n) return <div className="muted">No data yet.</div>;
  const top = Math.max(max, ...data.values, 1);
  const slot = (W - PX) / n, bw = Math.min(36, slot * 0.6);
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Bar chart">
      {[0, 50, 100].map(g => <line key={g} x1={PX} x2={W} y1={H - PB - (g / 100) * (H - PB - 10)} y2={H - PB - (g / 100) * (H - PB - 10)} className="gridline" />)}
      {data.values.map((v, i) => {
        const h = (v / top) * (H - PB - 10);
        const cx = PX + slot * i + slot / 2;
        return (
          <g key={i}>
            <rect x={cx - bw / 2} y={H - PB - h} width={bw} height={Math.max(h, 1)} rx={4} className="bar"><title>{`${data.labels[i]}: ${v}${suffix}`}</title></rect>
            <text x={cx} y={H - 6} textAnchor="middle" className="axis">{data.labels[i]}</text>
          </g>
        );
      })}
    </svg>
  );
}

/** circular percentage */
export function Ring({ value, size = 110, label }: { value: number; size?: number; label?: string }) {
  const r = 42, c = 2 * Math.PI * r;
  const color = value >= 80 ? 'var(--ok)' : value >= 60 ? 'var(--warn)' : 'var(--danger)';
  return (
    <div className="ring" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100">
        <circle cx="50" cy="50" r={r} className="ring-bg" />
        <circle cx="50" cy="50" r={r} stroke={color} className="ring-fg" strokeDasharray={c} strokeDashoffset={c * (1 - Math.min(100, value) / 100)} />
      </svg>
      <div className="ring-label"><strong>{value}%</strong>{label && <span>{label}</span>}</div>
    </div>
  );
}

/** horizontal labelled bars – e.g. skills or batch sizes */
export function HBars({ items, max = 100, suffix = '' }: { items: { label: string; value: number }[]; max?: number; suffix?: string }) {
  const top = Math.max(max, ...items.map(i => i.value), 1);
  return (
    <div className="hbars">
      {items.map(i => (
        <div key={i.label} className="hbar">
          <span className="hbar-label">{i.label}</span>
          <div className="hbar-track"><span style={{ width: `${(i.value / top) * 100}%` }} /></div>
          <span className="hbar-value">{i.value}{suffix}</span>
        </div>
      ))}
    </div>
  );
}
