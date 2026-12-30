import type { CSSProperties, ReactNode } from 'react';
import { LIME, RACE, SPORT_COLOR } from '../theme';
import { Icon, Rows, Stats } from '../ui/parts';

const KIND = { schedule: '#f5e08a', compute: LIME, storage: SPORT_COLOR.ride, delivery: SPORT_COLOR.run, security: RACE, outside: '#aab4cf' };
type Kind = keyof typeof KIND;
const KINDS: [Kind, string][] = [['schedule', 'Schedule'], ['compute', 'Compute'], ['storage', 'Storage'], ['delivery', 'Delivery'], ['security', 'Security'], ['outside', 'Outside AWS']];

function Path({ title, note, steps }: { title: string; note: string; steps: [Kind, string, string][] }) {
  return (
    <div className="path"><h4>{title}<span>{note}</span></h4>
      <ol>{steps.map(([kind, name, does]) => <li key={name} style={{ borderColor: KIND[kind] }}><b>{name}</b><span>{does}</span></li>)}</ol>
    </div>
  );
}

const MORNING: [string, string][] = [
  ['Wake', 'EventBridge starts the collector at 06:00 UTC. There is no server waiting in between.'],
  ['Collect', 'The collector reads its keys from Secrets Manager, then asks Intervals.icu for 400 days of sessions, daily fitness and sleep, and the power, pace and heart rate curves. They go into DynamoDB.'],
  ['Add detail', 'Strava adds segment results and routes. The last 14 days of sessions get a second-by-second file each.'],
  ['Look ahead', 'Planned workouts for the next 21 days and A, B and C races for the next year are saved.'],
  ['Pack', 'Everything the site needs goes into one file, so opening it takes one main download, not eight separate requests.'],
];

const SERVICES: [Kind, string, string][] = [
  ['schedule', 'EventBridge', 'Starts the daily run.'],
  ['compute', 'Lambda', 'All the code that runs: the collector, the PIN check, the manual sync, Strava sign-in, the data API, the operations widget and the shutdown.'],
  ['storage', 'DynamoDB', 'Three tables, for sessions, daily wellness and curves. Billed by use, so idle costs nothing.'],
  ['storage', 'S3', 'Holds the site and the data files the collector writes. The two are kept apart, so a release never touches your data.'],
  ['delivery', 'CloudFront', 'Serves the site from close by, and checks your sign-in on every request.'],
  ['delivery', 'API Gateway', 'Takes the PIN check and the manual sync. It also has a data API that needs an AWS sign-in, which the site does not use.'],
  ['security', 'Secrets Manager', 'Keeps the Intervals.icu and Strava keys. They are read when needed and never stored in the code.'],
  ['security', 'Parameter Store', 'Keeps both PINs and the key that signs your login, all encrypted.'],
  ['compute', 'CloudWatch and SNS', 'Watches for errors, slow runs and database faults, and emails when one appears.'],
  ['compute', 'CDK', 'Describes all of the above in Python, so the whole system can be rebuilt from the repository.'],
];

const BUDGET: [number, string][] = [[2.4, 'Early warning'], [3, 'Alert'], [5, 'Critical'], [10, 'Daily run switched off']];

const SKILLS: [string, string][] = [
  ['Cloud', 'Infrastructure as code, serverless design, database modelling, content delivery and access limited to what each part needs.'],
  ['Software', 'React and TypeScript in the browser, Python on the server, working with outside APIs and OAuth sign-in.'],
  ['Operations', 'Automated releases with checks, one-click rollback, alarms, and cost limits with a hard stop.'],
  ['Working with AI', 'Planning, building, reviewing and fault-finding with Claude. Options were argued and each change was checked before release.'],
];

const Block = ({ title, note, children }: { title: string; note?: string; children: ReactNode }) => <section><h3>{title} {note && <small>{note}</small>}</h3>{children}</section>;

export function Architecture() {
  const n = __INFRA__;
  return (
    <article className="detail arch">
      <header className="hero" style={{ '--tone': LIME } as CSSProperties}>
        <div><h2>How Training OS is built</h2>
          <p>All the work happens once each morning. Opening the site only reads finished files, so it is quick and costs almost nothing.</p></div>
        <Stats cols={4} items={[[n.stacks, 'CDK stacks'], [n.functions, 'Lambda functions'], [n.tables, 'Database tables'], [n.alarms, 'Alarms']]} />
      </header>
      <Block title="Two paths">
        <Path title="Every morning" note="06:00 UTC, about 20 seconds" steps={[['schedule', 'EventBridge', 'Starts the run'], ['compute', 'Collector', 'Lambda, Python'], ['outside', 'Intervals.icu, Strava', 'Your data'], ['storage', 'DynamoDB', 'Three tables'], ['storage', 'S3', 'Finished data files']]} />
        <Path title="When you open it" note="No database, no Lambda" steps={[['outside', 'Your browser', 'Phone or computer'], ['delivery', 'CloudFront', 'Nearest location'], ['security', 'Sign-in check', 'Every request'], ['storage', 'S3', 'The app and your data']]} />
        <div className="legend">{KINDS.map(([k, name]) => <span key={k}><i style={{ background: KIND[k] }} />{name}</span>)}</div>
      </Block>
      <div className="pair">
        <Block title="The morning run"><ol className="steps">{MORNING.map(([a, b]) => <li key={a}><b>{a}</b><p>{b}</p></li>)}</ol></Block>
        <div>
          <Block title="Cost" note="US dollars">
            <Stats cols={2} items={[['$1.64', 'November 2026, before credits'], ['$10', 'Monthly limit']]} />
            <p>Nearly all of it is Secrets Manager.</p>
            <Rows items={BUDGET.map(([v, what]) => [what, `$${v.toFixed(2)}`])} />
            <p className="foot">At $10 a function stops the daily run by itself. The site stays up with the last data it had.</p>
          </Block>
          <Block title="Keeping it safe">
            <ul className="plain">
              <li>A 4-digit PIN covers the pages and the data files. Five wrong tries start a wait that doubles each time.</li>
              <li>A sync can be started by hand, but only with that login and a second PIN of 6 digits, and once in ten minutes at most.</li>
              <li>Each function can reach only the tables, files and keys it needs.</li>
              <li>Releases use a short-lived AWS login. No AWS keys are stored in GitHub.</li>
              <li>Fitness, fatigue, FTP and best efforts come from Intervals.icu as they are, never recalculated here. The morning call is worked out here, from HRV, resting heart rate, sleep and form.</li>
            </ul>
          </Block>
        </div>
      </div>
      <Block title="What each service does"><dl className="services">{SERVICES.map(([k, name, does]) => <div key={name}><dt><i style={{ background: KIND[k] }} />{name}</dt><dd>{does}</dd></div>)}</dl></Block>
      <Block title="How a change goes live">
        <Path title="Every release" note="Roll back in one step" steps={[['outside', 'Branch', 'One change at a time'], ['compute', 'Checks', 'Tests and a full build'], ['compute', 'Merge', 'Starts the release'], ['storage', 'S3', 'New files first, page last'], ['security', 'Live test', 'Locked without a login, working with one']]} />
      </Block>
      <Block title="What it shows"><dl className="services">{SKILLS.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>
        <p className="links"><a href="https://github.com/lee-hop-dev/fitness-dashboard-aws" target="_blank" rel="noreferrer">Code on GitHub<Icon name="out" size={15} /></a><a href="https://www.youtube.com/@lh_cymru" target="_blank" rel="noreferrer">YouTube<Icon name="out" size={15} /></a></p>
        <p className="foot">Counts at the top come from the infrastructure code when each version is built.</p>
      </Block>
    </article>
  );
}
