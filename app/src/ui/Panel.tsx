import { useEffect, useRef, type ReactNode } from 'react';
import { Icon } from './parts';

/** Slides in from the right. Escape, the back button or the backdrop close it. */
export function Panel({ label, open, close, tools, wide, children }: { label: string; open: boolean; close: () => void; tools?: ReactNode; wide?: boolean; children: ReactNode }) {
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null;
    box.current?.focus({ preventScroll: true });
    box.current?.scrollTo(0, 0);
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    addEventListener('keydown', key);
    document.documentElement.classList.add('locked');
    return () => { removeEventListener('keydown', key); document.documentElement.classList.remove('locked'); before?.focus({ preventScroll: true }); };
  }, [open, close]);
  // One panel opening from another starts at the top too
  useEffect(() => { box.current?.scrollTo(0, 0); }, [label]);
  return (
    <>
      <div className={`shade ${open ? 'on' : ''}`} onClick={close} aria-hidden="true" />
      <aside ref={box} className={`panel ${wide ? 'wide' : ''} ${open ? 'on' : ''}`} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1} inert={!open}>
        <div className="panel-bar"><div>{tools}</div><button className="round" onClick={close} aria-label="Close"><Icon name="close" /></button></div>
        {children}
      </aside>
    </>
  );
}
