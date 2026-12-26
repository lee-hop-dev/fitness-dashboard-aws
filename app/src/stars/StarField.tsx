import { useEffect, useMemo, useRef, type RefObject } from 'react';
import { normal } from '../data/insights';
import { readings, type Model } from '../data/model';
import { MONTHS, addDays, daysBetween, parseDay, shortDay } from '../lib/dates';
import { pace } from '../lib/format';
import { AMBER, LIME, colorOf } from '../theme';
import { BANDS, HR, HRV, LOAD_MAX, RACE_W, RIDE_W, RUN_P, along, onGalaxy, place, plot, scatter, yearAngle, type Box, type Filter, type Night, type Scene, type Spot, type Star, type View } from './layouts';

const INK = '#c3cee8';
const RULE = 'rgba(255,255,255,.19)';

interface Props { model: Model; view: View; filter: Filter; paused: boolean; root: RefObject<HTMLDivElement | null>; onOpen: (id: string) => void }

/**
 * One canvas behind every page. Each session is a star that keeps its identity
 * and flies to a new place when the page changes. Pages mark where stars may
 * gather with a [data-orb] element, so layout stays in CSS.
 */
export function StarField({ model, view, filter, paused, root, onOpen }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const tip = useRef<HTMLDivElement>(null);
  const live = useRef({ view, filter, paused, onOpen });
  live.current = { view, filter, paused, onOpen };

  const data = useMemo(() => {
    const stars: Star[] = [...model.sessions].reverse().map((session, k) => ({ session, ago: daysBetween(session.day, model.today), a: scatter(k, 1), b: scatter(k, 2) }));
    const nights: Night[] = readings(model, 'hrv').map((r) => ({ day: r.day, ago: daysBetween(r.day, model.today), hrv: r.value })).slice(-stars.length);
    return { stars, nights, usual: normal(model, 'hrv') ?? 0, span: Math.max(30, stars[0]?.ago ?? 365) };
  }, [model]);

  useEffect(() => {
    const el = canvas.current!;
    const host = root.current!;
    const c = el.getContext('2d')!;
    const still = matchMedia('(prefers-reduced-motion: reduce)');
    const { stars, nights, usual, span } = data;
    let at: Spot[] | null = null;
    let boxes: Box[] = [];
    let shown: View | null = null;
    let W = 0;
    let H = 0;
    let spin = 0;
    let fade = 0;
    let count = 0;
    let frame = 0;
    let hot = -1;

    const measure = () => {
      boxes = [...host.querySelectorAll<HTMLElement>(`[data-page="${live.current.view}"] [data-orb]`)].map((e) => {
        let x = 0;
        let y = 0;
        // Offsets ignore the slide's transform, so stars aim for the final place
        for (let n: HTMLElement | null = e; n && n !== host; n = n.offsetParent as HTMLElement | null) { x += n.offsetLeft; y += n.offsetTop; }
        return { x, y, w: e.offsetWidth, h: e.offsetHeight };
      });
    };
    const text = (s: string, x: number, y: number, align: CanvasTextAlign = 'center') => { c.textAlign = align; c.fillText(s, x, y); };
    const rule = (b: Box, y: number, label: string) => {
      const p = plot(b);
      c.beginPath(); c.moveTo(p.left - 4, y); c.lineTo(p.right + 8, y); c.stroke();
      text(label, b.x + 2, y + 5, 'left');
    };
    const months = (b: Box, first: number, last: number) => {
      const p = plot(b);
      const every = b.w < 600 ? 3 : 1;
      const d = parseDay(addDays(model.today, -first));
      d.setDate(1);
      d.setMonth(d.getMonth() + 1);
      for (let i = 0; ; i++, d.setMonth(d.getMonth() + 1)) {
        const ago = Math.round((parseDay(model.today).getTime() - d.getTime()) / 864e5);
        if (ago < last) break;
        const x = p.left + ((first - ago) / Math.max(1, first - last)) * (p.right - p.left);
        if (d.getMonth() % every === 0 && x < p.right - 8) text(MONTHS[d.getMonth()]!.slice(0, 3), x, b.y + b.h - 6);
      }
    };
    const axes = (v: View) => {
      const b = boxes[0];
      if (!b?.w) return;
      const p = plot(b);
      const up = (f: number) => p.bottom - f * (p.bottom - p.top);
      c.globalAlpha = fade * fade;
      c.font = '500 14px "Archivo Variable", sans-serif';
      c.fillStyle = INK;
      c.strokeStyle = RULE;
      c.lineWidth = 1;
      if (v === 'today') {
        const r = Math.min(b.w * 0.47, b.h * 0.5) * 0.905;
        c.beginPath(); c.ellipse(b.x + b.w / 2, b.y + b.h / 2, r, r * 0.96, 0, 0, 7); c.stroke();
      } else if (v === 'fitness') {
        for (const y of [50, 100, 150]) rule(b, up(y / LOAD_MAX), String(y));
        months(b, span, 0);
      } else if (v === 'racing') {
        for (const y of [200, 250, 300]) rule(b, up(along(y, RACE_W)), `${y} W`);
        months(b, span, 0);
      } else if (v === 'body' && nights.length) {
        for (const y of [40, 60]) rule(b, up(along(y, HRV)), `${y} ms`);
        months(b, nights[0]!.ago, nights[nights.length - 1]!.ago);
      } else if (v === 'ride') {
        for (const y of [150, 250]) rule(b, up(along(y, RIDE_W)), `${y} W`);
        const r = boxes[1];
        if (r) { const q = plot(r); for (const y of [5, 6, 7]) rule(r, q.top + along(y, RUN_P) * (q.bottom - q.top), `${y}:00`); }
        for (const z of boxes) for (const bpm of [110, 140, 170]) { const q = plot(z); text(`${bpm} bpm`, q.left + along(bpm, HR) * (q.right - q.left), z.y + z.h - 6); }
      } else if (v === 'year') {
        for (const band of Object.values(BANDS)) {
          c.beginPath();
          for (let i = 0; i <= 90; i++) { const [x, y] = onGalaxy(b, (i / 90) * Math.PI * 2, band); if (i) c.lineTo(x, y); else c.moveTo(x, y); }
          c.stroke();
        }
        const now = parseDay(model.today);
        for (let i = 0; i < 12; i++) {
          const d = new Date(now.getFullYear(), now.getMonth() - i, 15);
          const [x, y] = onGalaxy(b, yearAngle((now.getTime() - d.getTime()) / 864e5, spin), 1.17);
          text(MONTHS[d.getMonth()]!.slice(0, 3), x, y + 5);
        }
      }
      c.globalAlpha = 1;
    };

    const draw = () => {
      frame = requestAnimationFrame(draw);
      const { view: v, filter: f, paused: halt } = live.current;
      if (halt || document.hidden) return;
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (!w || !h) return;
      const q = Math.min(2, devicePixelRatio || 1);
      if (el.width !== Math.round(w * q) || el.height !== Math.round(h * q)) {
        if (w !== W) at = null;
        el.width = Math.round(w * q);
        el.height = Math.round(h * q);
        shown = null;
      }
      W = w;
      H = h;
      if (shown !== v) { measure(); shown = v; fade = 0; hide(); } else if (count++ % 30 === 0) measure();
      const quiet = still.matches;
      if (!quiet) spin += 0.0005;
      fade = Math.min(1, fade + (quiet ? 1 : 0.02));
      const scene: Scene = { boxes, width: W, height: H, spin, filter: f, nights, span };
      c.setTransform(q, 0, 0, q, 0, 0);
      c.clearRect(0, 0, W, H);
      if (v === 'year' && boxes[0]) { const b = boxes[0]; c.fillStyle = 'rgba(7,11,28,.86)'; c.strokeStyle = 'rgba(255,255,255,.16)'; c.lineWidth = 1; c.beginPath(); c.roundRect(b.x, b.y, b.w, b.h, 20); c.fill(); c.stroke(); }
      axes(v);
      const jump = !at || quiet;
      at ??= stars.map(() => [0, 0, 1, 1]);
      const small = W < 760 ? 0.32 : 0.42;
      stars.forEach((s, k) => {
        const goal = place(s, k, v, scene);
        const now = at![k]!;
        const ease = jump ? 1 : 0.055 + s.b * 0.05;
        for (let i = 0; i < 4; i++) now[i]! += (goal[i]! - now[i]!) * ease;
        const night = v === 'body' ? nights[k] : undefined;
        const r = night ? 4.5 : (1.5 + Math.sqrt(s.session.load ?? 0) * small) * now[2];
        c.fillStyle = night ? (night.hrv >= usual ? LIME : AMBER) : colorOf(s.session);
        c.globalAlpha = 0.17 * now[3];
        c.beginPath(); c.arc(now[0], now[1], r * 2.4, 0, 7); c.fill();
        c.globalAlpha = Math.min(1, now[3]);
        c.beginPath(); c.arc(now[0], now[1], r, 0, 7); c.fill();
      });
      c.globalAlpha = 1;
      const h1 = at[hot];
      if (h1) { c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.arc(h1[0], h1[1], 12, 0, 7); c.stroke(); }
    };

    const nearest = (e: PointerEvent | MouseEvent) => {
      const r = host.getBoundingClientRect();
      const x = e.clientX - r.left;
      const y = e.clientY - r.top;
      let best = -1;
      let gap = 22 * 22;
      at?.forEach((p, k) => {
        if (p[3] < 0.4 || (live.current.view === 'body' && !nights[k])) return;
        const d = (p[0] - x) ** 2 + (p[1] - y) ** 2;
        if (d < gap) { gap = d; best = k; }
      });
      return best;
    };
    const hide = () => { hot = -1; tip.current!.style.opacity = '0'; };
    const inOrb = (e: Event) => (e.target as Element).closest?.('[data-orb]');
    const move = (e: PointerEvent) => {
      if (!inOrb(e)) { if (hot >= 0) hide(); return; }
      const k = nearest(e);
      (e.target as HTMLElement).style.cursor = k >= 0 ? 'pointer' : '';
      if (k === hot) return;
      if (k < 0) { hide(); return; }
      hot = k;
      const s = stars[k]!.session;
      const night = live.current.view === 'body' ? nights[k] : undefined;
      const bits = night
        ? [shortDay(night.day, model.today), `${Math.round(night.hrv)} ms HRV`]
        : [shortDay(s.day, model.today), s.watts ? `${Math.round(s.watts)} W` : s.sport === 'run' && s.speed ? `${pace(s.speed)} /km` : '', s.load !== null ? `${Math.round(s.load)} TSS` : 'no details from Strava'];
      const t = tip.current!;
      t.firstElementChild!.textContent = night ? 'Overnight HRV' : s.name;
      t.lastElementChild!.textContent = bits.filter(Boolean).join(', ');
      t.style.left = `${Math.max(8, Math.min(W - 246, at![k]![0] + 16))}px`;
      t.style.top = `${at![k]![1] + 14}px`;
      t.style.opacity = '1';
    };
    const open = (e: MouseEvent) => {
      if (!inOrb(e) || live.current.view === 'body') return;
      const k = nearest(e);
      if (k >= 0) { hide(); live.current.onOpen(stars[k]!.session.id); }
    };
    host.addEventListener('pointermove', move);
    host.addEventListener('pointerleave', hide);
    host.addEventListener('click', open);
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      host.removeEventListener('pointermove', move);
      host.removeEventListener('pointerleave', hide);
      host.removeEventListener('click', open);
    };
  }, [data, model, root]);

  return (
    <>
      <canvas ref={canvas} className="stars" aria-hidden="true" />
      <div ref={tip} className="tip" aria-hidden="true"><b /><span /></div>
    </>
  );
}
