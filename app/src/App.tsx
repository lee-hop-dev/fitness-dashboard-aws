import { useCallback, useEffect, useRef, useState, type TouchEvent } from 'react';
import { isoDate } from './lib/dates';
import { showSky } from './lib/sky';
import { Locked, loadModel } from './data/load';
import type { Model } from './data/model';
import { Architecture } from './panels/Architecture';
import { About, AllSessions, PlanPanel } from './panels/Others';
import { SessionPanel } from './panels/SessionPanel';
import { SportPanel } from './panels/SportPanel';
import { Body } from './pages/Body';
import { planKey } from './pages/common';
import { Fitness } from './pages/Fitness';
import { Racing } from './pages/Racing';
import { RideRun } from './pages/RideRun';
import { Today } from './pages/Today';
import { Year } from './pages/Year';
import { VIEWS, VIEW_NAME, useRoute, type Route } from './route';
import type { Filter } from './stars/layouts';
import { StarField } from './stars/StarField';
import { Icon } from './ui/parts';
import { Panel } from './ui/Panel';

export function App() {
  const [model, setModel] = useState<Model | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const load = useCallback(() => loadModel().then((m) => {
    setModel(m); setProblem(null); showSky(m.today);
    if (location.search) history.replaceState(history.state, '', location.pathname + location.hash);
  }, (e: unknown) => {
    // The login has run out. Reloading brings back the PIN screen. One try only,
    // so a data fault can never leave the page reloading for ever.
    if (e instanceof Locked && !location.search.includes('locked')) location.replace(`?locked${location.hash}`);
    else setProblem(e instanceof Error ? e.message : 'Something went wrong.');
  }), []);
  useEffect(() => void load(), [load]);

  // A tab left open overnight picks up the new day and the new sync
  useEffect(() => {
    const wake = () => { if (!document.hidden && model && (model.today !== isoDate(new Date()) || Date.now() - (model.generatedAt?.getTime() ?? 0) > 864e5)) void load(); };
    document.addEventListener('visibilitychange', wake);
    return () => document.removeEventListener('visibilitychange', wake);
  }, [model, load]);

  if (model) return <Shell m={model} />;
  return (
    <div className="boot"><div className="sky" /><div>{problem
      ? <><h1>Your data didn’t load.</h1><p>{problem} Check your connection, then try again.</p><button className="pill" onClick={() => { setProblem(null); void load(); }}>Try again</button> <a className="pill" href="classic/index.html">Previous site</a></>
      : <><span className="pulse" /><p role="status">Gathering your stars</p></>}</div></div>
  );
}

function Shell({ m }: { m: Model }) {
  const { route, go, open, close } = useRoute();
  const [filter, setFilter] = useState<Filter>(null);
  const root = useRef<HTMLDivElement>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const i = VIEWS.indexOf(route.view);
  const panelOpen = route.panel !== null;
  const step = useCallback((n: number) => { const v = VIEWS[i + n]; if (v) go(v); }, [i, go]);
  const openSession = useCallback((id: string) => open('session', id), [open]);

  // Keep the last panel on screen while it slides away
  const [kept, keep] = useState<Route['panel']>(route.panel);
  if (route.panel && (route.panel.kind !== kept?.kind || route.panel.id !== kept.id)) keep(route.panel);

  useEffect(() => { scrollTo(0, 0); document.title = `${VIEW_NAME[route.view]} | Training OS`; }, [route.view]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (panelOpen || e.altKey || e.metaKey || e.ctrlKey || (e.target as Element).closest('input,iframe,.leaflet-container')) return;
      if (e.key === 'ArrowRight') step(1);
      if (e.key === 'ArrowLeft') step(-1);
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [panelOpen, step]);

  const touchStart = (e: TouchEvent) => {
    const t = e.touches[0]!;
    start.current = e.touches.length > 1 || (e.target as Element).closest('[data-noswipe]') ? null : { x: t.clientX, y: t.clientY };
  };
  const touchEnd = (e: TouchEvent) => {
    const t = e.changedTouches[0]!;
    if (!start.current) return;
    const dx = t.clientX - start.current.x;
    if (Math.abs(dx) > 55 && Math.abs(dx) > 1.6 * Math.abs(t.clientY - start.current.y)) step(dx < 0 ? 1 : -1);
    start.current = null;
  };

  const synced = m.generatedAt;
  const late = !synced || Date.now() - synced.getTime() > 36 * 36e5;
  const page = { m, open };
  const pages = {
    today: <Today {...page} />, fitness: <Fitness {...page} />, ride: <RideRun {...page} />, body: <Body {...page} />,
    racing: <Racing {...page} active={route.view === 'racing'} />, year: <Year {...page} filter={filter} setFilter={setFilter} />,
  };
  const session = kept?.kind === 'session' ? m.sessions.findIndex((s) => s.id === kept.id) : -1;
  const plan = kept?.kind === 'plan' ? m.plan.find((p) => planKey(p) === kept.id) : undefined;

  return (
    <>
      <div ref={root} className={`app ${route.view === 'year' ? '' : 'calm'}`} inert={panelOpen}>
        <div className="sky-wrap" aria-hidden="true"><div className="sky" style={{ transform: `translate3d(${4 - i * 1.6}%,0,0) scale(1.2)` }} /></div>
        <StarField model={m} view={route.view} filter={filter} paused={panelOpen} root={root} onOpen={openSession} />
        <div className="frame">
          <div className="top"><button className="brand" onClick={() => go('today')}>Training OS</button>
            <div><span className={late ? 'late' : ''}>{synced ? `${late ? 'Last synced' : 'Synced'} ${late ? `${synced.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}, ` : ''}${synced.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}` : 'Sync time unknown'}</span>
              <button className="round small" onClick={() => open('sessions')} aria-label="Search all sessions"><Icon name="search" size={18} /></button><button className="round small" onClick={() => open('about')} aria-label="About Training OS"><Icon name="info" size={18} /></button></div></div>
          <main onTouchStart={touchStart} onTouchEnd={touchEnd}>
            {VIEWS.map((v, k) => <div key={v} data-page={v} className={`page ${k === i ? 'on' : k < i ? 'before' : 'after'}`} inert={k !== i}>{pages[v]}</div>)}
          </main>
          <nav className="dock" aria-label="Pages">
            <button className="arrow" onClick={() => step(-1)} disabled={i === 0} aria-label="Previous page"><Icon name="left" /></button>
            <div className="tabs"><span className="thumb" style={{ transform: `translateX(${i * 100}%)` }} />{VIEWS.map((v) => <button key={v} onClick={() => go(v)} aria-current={v === route.view ? 'page' : undefined} aria-label={VIEW_NAME[v]}><Icon name={v} /><span>{VIEW_NAME[v]}</span></button>)}</div>
            <button className="arrow" onClick={() => step(1)} disabled={i === VIEWS.length - 1} aria-label="Next page"><Icon name="right" /></button>
          </nav>
        </div>
      </div>
      <Panel wide={kept?.kind === 'session' || kept?.kind === 'architecture'} open={panelOpen} close={close} label={kept?.kind === 'session' ? 'Session detail' : kept?.kind === 'plan' ? 'Planned session' : kept?.kind === 'about' ? 'About' : kept?.kind === 'architecture' ? 'Architecture' : 'More detail'}
        tools={kept?.kind === 'architecture' ? <button className="round" onClick={() => open('about')} aria-label="Back to About"><Icon name="left" /></button> : session >= 0 && <><button className="round" disabled={session >= m.sessions.length - 1} onClick={() => openSession(m.sessions[session + 1]!.id)} aria-label="Older session"><Icon name="left" /></button><button className="round" disabled={session === 0} onClick={() => openSession(m.sessions[session - 1]!.id)} aria-label="Newer session"><Icon name="right" /></button></>}>
        {kept?.kind === 'session' && (session >= 0 ? <SessionPanel key={kept.id} s={m.sessions[session]!} m={m} /> : <p className="quiet">That session isn’t in the last 13 months.</p>)}
        {kept?.kind === 'plan' && (plan ? <PlanPanel p={plan} m={m} /> : <p className="quiet">That planned session has gone from your calendar.</p>)}
        {kept?.kind === 'sport' && <SportPanel key={kept.id} id={kept.id} m={m} open={openSession} />}
        {kept?.kind === 'sessions' && <AllSessions m={m} open={openSession} />}
        {kept?.kind === 'about' && <About m={m} more={() => open('architecture')} />}
        {kept?.kind === 'architecture' && <Architecture />}
      </Panel>
    </>
  );
}
