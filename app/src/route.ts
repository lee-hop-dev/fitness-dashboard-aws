import { useCallback, useEffect, useState } from 'react';
import type { View } from './stars/layouts';

export const VIEWS: View[] = ['today', 'fitness', 'ride', 'body', 'racing', 'year'];
export const VIEW_NAME: Record<View, string> = { today: 'Today', fitness: 'Fitness', ride: 'Ride, run', body: 'Body', racing: 'Racing', year: 'Year' };
const PANELS = ['session', 'plan', 'sport', 'sessions', 'about', 'architecture'] as const;
export type PanelKind = (typeof PANELS)[number];
export interface Route { view: View; panel: { kind: PanelKind; id: string } | null }

/** `#/ride/session/i123`: a page, then what is open on top of it. */
export function parseRoute(hash: string): Route {
  const [view, kind, id = ''] = hash.replace(/^#\/?/, '').split('/').map((s) => { try { return decodeURIComponent(s); } catch { return ''; } });
  return {
    view: VIEWS.includes(view as View) ? (view as View) : 'today',
    panel: PANELS.includes(kind as PanelKind) ? { kind: kind as PanelKind, id } : null,
  };
}
export const toHash = (r: Route) => `#/${[r.view, ...(r.panel ? [r.panel.kind, r.panel.id] : [])].filter(Boolean).map(encodeURIComponent).join('/')}`;

export function useRoute() {
  const [route, setRoute] = useState(() => parseRoute(location.hash));
  useEffect(() => {
    const sync = () => setRoute(parseRoute(location.hash));
    addEventListener('popstate', sync);
    addEventListener('hashchange', sync);
    return () => { removeEventListener('popstate', sync); removeEventListener('hashchange', sync); };
  }, []);

  const put = useCallback((r: Route, mode: 'push' | 'replace') => {
    history[mode === 'push' ? 'pushState' : 'replaceState']({ inApp: true }, '', toHash(r));
    setRoute(r);
  }, []);
  // Page moves replace, so the back button closes a panel or leaves the site.
  // It never makes someone retrace every slide.
  const go = useCallback((view: View) => put({ view, panel: null }, 'replace'), [put]);
  const open = useCallback((kind: PanelKind, id = '') => {
    const now = parseRoute(location.hash);
    put({ view: now.view, panel: { kind, id } }, now.panel ? 'replace' : 'push');
  }, [put]);
  const close = useCallback(() => {
    const now = parseRoute(location.hash);
    if (!now.panel) return;
    if ((history.state as { inApp?: boolean } | null)?.inApp) history.back();
    else put({ view: now.view, panel: null }, 'replace');
  }, [put]);
  return { route, go, open, close };
}
