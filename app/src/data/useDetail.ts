import { useEffect, useState } from 'react';
import { loadDetail } from './load';
import type { RawDetail } from './types';

type State = { status: 'loading' } | { status: 'none' } | { status: 'failed' } | { status: 'ready'; detail: RawDetail };
export function useDetail(id: string | null): State {
  const [state, set] = useState<State>({ status: 'loading' });
  useEffect(() => {
    if (!id) return;
    let gone = false;
    set({ status: 'loading' });
    loadDetail(id).then((d) => { if (!gone) set(d ? { status: 'ready', detail: d } : { status: 'none' }); }, () => { if (!gone) set({ status: 'failed' }); });
    return () => { gone = true; };
  }, [id]);
  return state;
}
