import { useId, useState, type PointerEvent, type ReactNode } from 'react';
import type { Axis } from '../lib/scales';

type Y = (number | null)[];
export interface Line { values: Y; color: string; name: string; unit?: string; fill?: boolean; width?: number; format?: (v: number) => string }
/** A second measure behind the lines, read from its own marks on the right. `share` keeps it to the lower part of the chart. */
export interface Back { values: Y; axis: Axis; name: string; color: string; format: (v: number) => string; as?: 'bars' | 'area'; share?: number }
interface LineProps {
  back?: Back; lines: Line[]; label: string; height: number; xs?: number[]; min?: number; max?: number; flip?: boolean;
  band?: [number, number]; at?: (i: number) => string; ticks?: [number, string][]; hover?: number | null; onHover?: (i: number | null) => void; axis?: Axis; refs?: { value: number; label: string }[];
}

const Ticks = ({ ticks }: { ticks: [number, string][] }) => <div className="ticks">{ticks.map(([f, t]) => <span key={f} style={{ left: `${f * 100}%`, transform: `translateX(${f < 0.03 ? 0 : f > 0.97 ? -100 : -50}%)` }}>{t}</span>)}</div>;
const show = (l: Line, v: number) => (l.format ? l.format(v) : `${Math.round(v)}`) + (l.unit ? ` ${l.unit}` : '');

/** Line chart with a readout. Gaps in the data are gaps in the line. */
/** Marks up the side, with a faint line across for each. `f` is how far up, from 0 to 1. */
export function Rules({ axis, flip }: { axis: Axis; flip?: boolean }) {
  const lo = axis.ticks[0]!;
  const span = axis.ticks.at(-1)! - lo || 1;
  return <div className="rules" aria-hidden="true">{axis.ticks.map((t) => { const f = (t - lo) / span; return <span key={t} className={t === 0 ? 'zero' : ''} style={{ bottom: `${(flip ? 1 - f : f) * 100}%` }}><em>{axis.text ? axis.text(t) : t.toLocaleString('en-GB')}</em></span>; })}</div>;
}

/** Marks on the right for the measure behind. The lines across belong to the left-hand scale. */
function RightMarks({ axis, share = 1 }: { axis: Axis; share?: number }) {
  const lo = axis.ticks[0]!;
  const span = axis.ticks.at(-1)! - lo || 1;
  const every = Math.ceil((axis.ticks.length - 1) / (share < 1 ? 3 : 10));
  return <div className="right-marks" aria-hidden="true">{axis.ticks.filter((_, i) => i % every === 0).map((t) => <em key={t} style={{ bottom: `${((t - lo) / span) * share * 100}%` }}>{axis.text ? axis.text(t) : t.toLocaleString('en-GB')}</em>)}</div>;
}

export function LineChart({ back, lines, label, height, xs, min, max, flip, band, at, ticks, hover, onHover, axis, refs }: LineProps) {
  const [own, setOwn] = useState<number | null>(null);
  const id = useId();
  const i = hover === undefined ? own : hover;
  const set = onHover ?? setOwn;
  const n = Math.max(...lines.map((l) => l.values.length));
  const all = lines.flatMap((l) => l.values.filter((v): v is number => v !== null));
  if (all.length < 2) return <p className="quiet">Not enough data for this chart yet.</p>;
  if (axis) { min = axis.ticks[0]!; max = axis.ticks.at(-1)!; }
  const lo0 = min ?? Math.min(...all);
  const hi0 = max ?? Math.max(...all);
  const pad = (hi0 - lo0 || 1) * 0.06;
  const lo = min ?? lo0 - pad;
  const hi = max ?? hi0 + pad;
  const x = (k: number) => (xs ? xs[k]! : n > 1 ? k / (n - 1) : 0) * 1000;
  const y = (v: number) => { const f = axis ? Math.max(0, Math.min(1, (v - lo) / (hi - lo || 1))) : (v - lo) / (hi - lo || 1); return (flip ? f : 1 - f) * 300; };
  const path = (v: Y) => {
    let d = '';
    let pen = false;
    v.forEach((q, k) => { if (q === null) { pen = false; return; } d += `${pen ? 'L' : 'M'}${x(k).toFixed(1)} ${y(q).toFixed(1)}`; pen = true; });
    return d;
  };
  /** The shading under a line. It stops at a gap, so days with no reading are never painted in. */
  const area = (v: Y, at = y) => {
    let d = '';
    let from: number | null = null;
    v.forEach((q, k) => {
      if (q === null) return;
      if (from === null) { d += `M${x(k).toFixed(1)} 300`; from = k; }
      d += `L${x(k).toFixed(1)} ${at(q).toFixed(1)}`;
      if (v[k + 1] == null) { d += `V300Z`; from = null; }
    });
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
  const behind = i === null ? null : back?.values[i] ?? null;
  const yb = (v: number) => { const [a, b] = [back!.axis.ticks[0]!, back!.axis.ticks.at(-1)!]; return (1 - Math.max(0, Math.min(1, (v - a) / (b - a || 1))) * (back!.share ?? 1)) * 300; };
  const half = (1000 / Math.max(1, n)) * 0.36;
  const latest = lines.map((l) => { const v = [...l.values].reverse().find((q) => q !== null); return v == null ? '' : `${l.name} ${show(l, v)}`; }).filter(Boolean).join(', ');
  return (
    <div className={`chart ${axis ? 'axed' : ''} ${back ? 'two' : ''}`}>
      <div className="plot" style={{ height }} onPointerMove={move} onPointerDown={move} onPointerLeave={() => set(null)} data-noswipe>
        {axis && <Rules axis={axis} flip={flip} />}
        {back && <RightMarks axis={back.axis} share={back.share} />}
        <svg viewBox="0 0 1000 300" preserveAspectRatio="none" role="img" aria-label={`${label}. Latest: ${latest}.`}>
          <defs>{lines.map((l, k) => l.fill && <linearGradient key={k} id={`${id}${k}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={l.color} stopOpacity=".38" /><stop offset="1" stopColor={l.color} stopOpacity=".03" /></linearGradient>)}</defs>
          {band && <rect x="0" width="1000" y={Math.min(y(band[0]), y(band[1]))} height={Math.abs(y(band[0]) - y(band[1]))} fill="#fff" opacity=".1" />}
          {back?.as === 'area' && <path d={area(back.values, yb)} fill={back.color} opacity=".42" />}
          {back?.as !== 'area' && back?.values.map((v, k) => { if (v === null) return null; const [a, b] = [Math.max(0, x(k) - half), Math.min(1000, x(k) + half)]; return <rect key={`b${k}`} x={a} width={b - a} y={yb(v)} height={300 - yb(v)} fill={back.color} opacity={k === i ? 1 : 0.62} />; })}
          {lines.map((l, k) => { const d = path(l.values); return (
            <g key={k}>
              {l.fill && <path d={area(l.values)} fill={`url(#${id}${k})`} />}
              <path d={d} fill="none" stroke={l.color} strokeWidth={l.width ?? 2.5} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            </g>); })}
        </svg>
        {refs?.map((r) => <span key={r.label} className="ref" style={{ top: `${y(r.value) / 3}%` }}><em>{r.label}</em></span>)}
        {i !== null && <span className="cursor" style={{ left: `${x(i) / 10}%` }} />}
        {i !== null && (values.length > 0 || behind !== null) && (
          <div className="readout" style={x(i) > 500 ? { right: `${102 - x(i) / 10}%` } : { left: `${2 + x(i) / 10}%` }}>
            {at && <b>{at(i)}</b>}{values.map(({ l, v }) => <span key={l.name}><i style={{ background: l.color }} />{l.name} {show(l, v)}</span>)}{back && behind !== null && <span><i style={{ background: back.color }} />{back.name} {back.format(behind)}</span>}
          </div>)}
      </div>
      {ticks && <Ticks ticks={ticks} />}
    </div>
  );
}

interface StepsProps { values: Y; axis: Axis; label: string; height: number; up: string; down: string; ticks?: [number, string][]; hover: number | null; onHover: (i: number | null) => void; text: (v: number) => string }
/** One step a day, coloured by which side of zero it falls. Lines up with a LineChart above it and shares its cursor. */
export function Steps({ values, axis, label, height, up, down, ticks, hover, onHover, text }: StepsProps) {
  const n = values.length;
  const [lo, hi] = [axis.ticks[0]!, axis.ticks.at(-1)!];
  const x = (k: number) => Math.max(0, Math.min(1, k / Math.max(1, n - 1))) * 1000;
  const y = (v: number) => (1 - Math.max(0, Math.min(1, (v - lo) / (hi - lo)))) * 300;
  // Each side is its own shape, resting on the zero line. A day with no value ends the shape.
  const side = (sign: 1 | -1) => {
    let d = '';
    let pen = false;
    values.forEach((v, k) => {
      if (v === null) { if (pen) d += `V${y(0)}Z`; pen = false; return; }
      const h = y(v * sign > 0 ? v : 0).toFixed(1);
      d += `${pen ? '' : `M${x(k - 0.5).toFixed(1)} ${y(0)}`}V${h}H${x(k + 0.5).toFixed(1)}`;
      pen = true;
    });
    return pen ? `${d}V${y(0)}Z` : d;
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const b = e.currentTarget.getBoundingClientRect();
    onHover(Math.round(Math.max(0, Math.min(1, (e.clientX - b.left) / b.width)) * (n - 1)));
  };
  const last = [...values].reverse().find((v) => v !== null);
  return (
    <div className="chart axed">
      <div className="plot" style={{ height }} onPointerMove={move} onPointerDown={move} onPointerLeave={() => onHover(null)} data-noswipe>
        <Rules axis={axis} />
        <svg viewBox="0 0 1000 300" preserveAspectRatio="none" role="img" aria-label={`${label}.${last == null ? '' : ` Latest: ${text(last)}.`}`}>
          {([[1, up], [-1, down]] as const).map(([sign, color]) => <path key={sign} d={side(sign)} fill={color} fillOpacity=".3" stroke={color} strokeWidth="1.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />)}
        </svg>
        {hover !== null && <span className="cursor" style={{ left: `${x(hover) / 10}%` }} />}
      </div>
      {ticks && <Ticks ticks={ticks} />}
    </div>
  );
}

export interface Bar { value: number; label?: ReactNode; top?: string; color?: string; title: string; parts?: { value: number; color: string }[]; onClick?: () => void }
export function Bars({ bars, height, color, label, axis }: { bars: Bar[]; height: number; color: string; label: string; axis?: Axis }) {
  const max = axis ? axis.ticks.at(-1)! : Math.max(1, ...bars.map((b) => b.value));
  if (axis) return (
    <div className="chart axed" role="group" aria-label={label}>
      <div className="plot" style={{ height }}><Rules axis={axis} />
        <div className="bars">{bars.map((b, k) => <div key={k} className="bar-cell" title={b.title} role="img" aria-label={b.title}>
          <span className="bar" style={{ height: `${b.value > 0 ? Math.max(1.5, (b.value / max) * 100) : 0}%`, background: b.parts ? undefined : b.color ?? color }}>{b.parts?.filter((p) => p.value > 0).map((p, j) => <i key={j} style={{ flexGrow: p.value, background: p.color }} />)}</span></div>)}</div>
      </div>
      {bars.some((b) => b.label) && <div className="bars names">{bars.map((b, k) => <div key={k} className="bar-cell"><span className="bar-label">{b.label}</span></div>)}</div>}
    </div>);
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

export interface Dot { x: number; y: number; color: string; id: string; title: string; text: string; big?: boolean }
/** Every session as a dot, with an axis each way. Tap one to open it. */
export function Dots({ dots, x, y, ticks, height, label, flip, xTitle, onOpen }: { dots: Dot[]; x: [number, number]; y: Axis; ticks: [number, string][]; height: number; label: string; flip?: boolean; xTitle?: string; onOpen: (id: string) => void }) {
  const [hot, setHot] = useState<number | null>(null);
  const lo = y.ticks[0]!;
  const span = y.ticks.at(-1)! - lo;
  const clamp = (v: number) => Math.max(0, Math.min(1, v));
  const px = (d: Dot) => clamp((d.x - x[0]) / (x[1] - x[0] || 1));
  const py = (d: Dot) => { const f = clamp((d.y - lo) / span); return flip ? f : 1 - f; };
  const near = (e: { clientX: number; clientY: number; currentTarget: HTMLElement }) => {
    const b = e.currentTarget.getBoundingClientRect();
    let best: number | null = null;
    let gap = 24 * 24;
    dots.forEach((d, k) => { const g = (px(d) * b.width - (e.clientX - b.left)) ** 2 + (py(d) * b.height - (e.clientY - b.top)) ** 2; if (g < gap) { gap = g; best = k; } });
    return best;
  };
  const h = hot === null ? null : dots[hot];
  return (
    <div className="chart axed">
      <div className="plot" style={{ height, cursor: h ? 'pointer' : undefined }} onPointerMove={(e) => setHot(near(e))} onPointerLeave={() => setHot(null)} onClick={(e) => { const k = near(e); if (k !== null) onOpen(dots[k]!.id); }}>
        <Rules axis={y} flip={flip} />
        <svg role="img" aria-label={`${label}. ${dots.length} sessions.`}>{dots.map((d, k) => <circle key={d.id} cx={`${px(d) * 100}%`} cy={`${py(d) * 100}%`} r={k === hot ? 7 : d.big ? 5 : 3.6} fill={d.color} fillOpacity={k === hot ? 1 : 0.72} stroke={k === hot ? '#fff' : 'none'} strokeWidth="2" />)}</svg>
        {h && <div className="readout" style={{ ...(px(h) > 0.5 ? { right: `${103 - px(h) * 100}%` } : { left: `${3 + px(h) * 100}%` }), top: `${Math.min(70, py(h) * 100)}%` }}><b>{h.title}</b><span>{h.text}</span></div>}
      </div>
      <Ticks ticks={ticks} />
      {xTitle && <p className="axis-title">{xTitle}</p>}
    </div>
  );
}
