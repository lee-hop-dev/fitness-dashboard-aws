import { useId, useState, type PointerEvent, type ReactNode } from 'react';

type Y = (number | null)[];
export interface Line { values: Y; color: string; name: string; unit?: string; fill?: boolean; width?: number; format?: (v: number) => string }
interface LineProps {
  lines: Line[]; label: string; height: number; xs?: number[]; min?: number; max?: number; flip?: boolean;
  band?: [number, number]; at?: (i: number) => string; ticks?: [number, string][]; hover?: number | null; onHover?: (i: number | null) => void; marks?: { x: number; label: string }[]; children?: ReactNode;
}

const show = (l: Line, v: number) => (l.format ? l.format(v) : `${Math.round(v)}`) + (l.unit ? ` ${l.unit}` : '');

/** Line chart with a readout. Gaps in the data are gaps in the line. */
export function LineChart({ lines, label, height, xs, min, max, flip, band, at, ticks, hover, onHover, marks }: LineProps) {
  const [own, setOwn] = useState<number | null>(null);
  const id = useId();
  const i = hover === undefined ? own : hover;
  const set = onHover ?? setOwn;
  const n = Math.max(...lines.map((l) => l.values.length));
  const all = lines.flatMap((l) => l.values.filter((v): v is number => v !== null));
  if (all.length < 2) return <p className="quiet">Not enough data for this chart yet.</p>;
  const lo0 = min ?? Math.min(...all);
  const hi0 = max ?? Math.max(...all);
  const pad = (hi0 - lo0 || 1) * 0.06;
  const lo = min ?? lo0 - pad;
  const hi = max ?? hi0 + pad;
  const x = (k: number) => (xs ? xs[k]! : n > 1 ? k / (n - 1) : 0) * 1000;
  const y = (v: number) => { const f = (v - lo) / (hi - lo || 1); return (flip ? f : 1 - f) * 300; };
  const path = (v: Y) => {
    let d = '';
    let pen = false;
    v.forEach((q, k) => { if (q === null) { pen = false; return; } d += `${pen ? 'L' : 'M'}${x(k).toFixed(1)} ${y(q).toFixed(1)}`; pen = true; });
    return d;
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const b = e.currentTarget.getBoundingClientRect();
    const f = Math.max(0, Math.min(1, (e.clientX - b.left) / b.width));
    if (!xs) { set(Math.round(f * (n - 1))); return; }
    let best = 0;
    xs.forEach((q, k) => { if (Math.abs(q - f) < Math.abs(xs[best]! - f)) best = k; });
    set(best);
  };
  const values = i === null ? [] : lines.flatMap((l) => { const v = l.values[i]; return v == null ? [] : [{ l, v }]; });
  const latest = lines.map((l) => { const v = [...l.values].reverse().find((q) => q !== null); return v == null ? '' : `${l.name} ${show(l, v)}`; }).filter(Boolean).join(', ');
  return (
    <div className="chart">
      <div className="plot" style={{ height }} onPointerMove={move} onPointerDown={move} onPointerLeave={() => set(null)} data-noswipe>
        <svg viewBox="0 0 1000 300" preserveAspectRatio="none" role="img" aria-label={`${label}. Latest: ${latest}.`}>
          <defs>{lines.map((l, k) => l.fill && <linearGradient key={k} id={`${id}${k}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={l.color} stopOpacity=".38" /><stop offset="1" stopColor={l.color} stopOpacity=".03" /></linearGradient>)}</defs>
          {band && <rect x="0" width="1000" y={Math.min(y(band[0]), y(band[1]))} height={Math.abs(y(band[0]) - y(band[1]))} fill="#fff" opacity=".1" />}
          {lines.map((l, k) => { const d = path(l.values); const f = l.values.findIndex((v) => v !== null); const e = l.values.length - 1 - [...l.values].reverse().findIndex((v) => v !== null); return (
            <g key={k}>
              {l.fill && <path d={`${d.replace(/(?<!^)M/g, 'L')}L${x(e)} 300L${x(f)} 300Z`} fill={`url(#${id}${k})`} />}
              <path d={d} fill="none" stroke={l.color} strokeWidth={l.width ?? 2.5} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            </g>); })}
        </svg>
        {marks?.map((m) => <span key={m.label} className="mark" style={{ left: `${m.x * 100}%` }}>{m.label}</span>)}
        {i !== null && <span className="cursor" style={{ left: `${x(i) / 10}%` }} />}
        {i !== null && values.length > 0 && (
          <div className="readout" style={x(i) > 500 ? { right: `${102 - x(i) / 10}%` } : { left: `${2 + x(i) / 10}%` }}>
            {at && <b>{at(i)}</b>}{values.map(({ l, v }) => <span key={l.name}><i style={{ background: l.color }} />{l.name} {show(l, v)}</span>)}
          </div>)}
      </div>
      {ticks && <div className="ticks">{ticks.map(([f, t]) => <span key={f} style={{ left: `${f * 100}%`, transform: `translateX(${f < 0.03 ? 0 : f > 0.97 ? -100 : -50}%)` }}>{t}</span>)}</div>}
    </div>
  );
}

export interface Bar { value: number; label?: ReactNode; top?: string; color?: string; title: string; parts?: { value: number; color: string }[]; onClick?: () => void }
export function Bars({ bars, height, color, label }: { bars: Bar[]; height: number; color: string; label: string }) {
  const max = Math.max(1, ...bars.map((b) => b.value));
  return (
    <div className="bars" role="group" aria-label={label}>
      {bars.map((b, k) => {
        const h = b.value > 0 ? Math.max(4, (b.value / max) * height) : 0;
        const body = (
          <>
            {b.top !== undefined && <b className="bar-top">{b.top}</b>}
            <span className="bar" style={{ height: h || 3, background: h ? (b.parts ? undefined : b.color ?? color) : 'rgba(255,255,255,.16)' }}>
              {h > 0 && b.parts?.filter((p) => p.value > 0).map((p, j) => <i key={j} style={{ flexGrow: p.value, background: p.color }} />)}
            </span>
            {b.label !== undefined && <span className="bar-label">{b.label}</span>}
          </>);
        return b.onClick
          ? <button key={k} className="bar-cell" title={b.title} aria-label={b.title} onClick={b.onClick}>{body}</button>
          : <div key={k} className="bar-cell" title={b.title} role="img" aria-label={b.title}>{body}</div>;
      })}
    </div>
  );
}

export function Legend({ items }: { items: [string, string][] }) {
  return <div className="legend">{items.map(([name, color]) => <span key={name}><i style={{ background: color }} />{name}</span>)}</div>;
}
