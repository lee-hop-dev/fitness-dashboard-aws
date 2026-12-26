import type { ReactNode } from 'react';
import type { Headline } from '../data/insights';
import type { Model, Planned } from '../data/model';
import type { PanelKind } from '../route';

export interface PageProps { m: Model; open: (kind: PanelKind, id?: string) => void }

export const Title = ({ kicker, line }: { kicker: string; line: Headline }) => (
  <header className="title"><p>{kicker}</p><h1><b>{line[0]}</b> {line[1]}</h1></header>
);
export const Grid = ({ children }: { children: ReactNode }) => <div className="grid">{children}</div>;
export const None = ({ children }: { children: ReactNode }) => <p className="quiet">{children}</p>;
export const planKey = (p: Planned) => `${p.day}~${p.id}`;
