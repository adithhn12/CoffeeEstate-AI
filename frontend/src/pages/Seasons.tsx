import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, ArrowRight, CheckCircle2 } from 'lucide-react';
import { fetchJson } from '../api/client';
import './season.css';

type Totals = {
  picked: number;
  expenses: number;
  wages: number;
  paid: number;
  due: number;
  cost: number;
  per_kg: number;
  stock: number;
  dispatched: number;
  rejected: number;
  uncollected: number;
};
type Block = Totals & { id: number; name: string };
type Entry = {
  id: number;
  kind: string;
  day: string;
  name: string;
  section_id: number;
  status: string;
  people: number;
  notes: string;
  kg: number;
  paise: number;
  void: string;
  lot: number;
  grade: string;
  rejected: number;
  log: number;
  method: string;
  worker_ids: number[];
  rate: number;
  base: number;
};
type Season = {
  id: number;
  name: string;
  opened: string;
  closed?: string;
  target: number;
  days: number;
  rate: number;
  sample_goal: number;
  interval: number;
  sections: Block[];
  finished: number[];
  totals: Totals;
  entries: Entry[];
  logs: {
    id: number;
    section_id: number;
    day: string;
    kg: number;
    people: number;
    hours: number;
  }[];
};
type Workspace = {
  today: string;
  workers: { id: number; name: string; section_id: number; active: boolean }[];
  seasons: Season[];
};
const money = (v: number) =>
  'INR ' + v.toLocaleString('en-IN', { maximumFractionDigits: 2 });
const endpoint = '/api/seasons';
const tabs = [
  'Overview',
  'Calendar',
  'Picking & wages',
  'Expenses',
  'Lots & dispatch',
  'Compare',
];
const amount = (n: number) => +n.toFixed(2);

function useSeasons() {
  const [data, set] = useState<Workspace>();
  const [error, fail] = useState('');
  const load = () =>
    fetchJson<Workspace>(endpoint)
      .then(set)
      .catch((e) => fail(e.message));
  useEffect(() => {
    void load();
  }, []);
  return { data, load, error, fail };
}

export function Today({ sections }: { sections: any[] }) {
  const { data, error } = useSeasons();
  if (error) return <p role="alert">{error}</p>;
  if (!data) return null;
  const s = data.seasons.find((x) => !x.closed);
  if (!s)
    return (
      <Link
        className="block rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-950 text-sm"
        to="/seasons"
      >
        Open a harvest season to track targets, picking costs and deliveries{' '}
        <ArrowRight size={16} className="inline" />
      </Link>
    );
  const today = s.entries.filter((x) => x.day === data.today && !x.void);
  const plans = s.entries
    .filter((x) => x.status === 'scheduled')
    .sort((a, b) => a.day.localeCompare(b.day));
  const tasks = sections.filter(
    (x) =>
      !x.finished &&
      (x.pending_reanalysis ||
        x.harvest_priority?.startsWith('Critical') ||
        x.harvest_priority?.startsWith('Ready') ||
        x.active_operation?.status === 'in_progress'),
  );
  const kg = amount(
    s.logs.filter((x) => x.day === data.today).reduce((n, x) => n + x.kg, 0),
  );
  return (
    <section className="rounded-2xl p-5 bg-estate-950 text-white">
      <div className="flex flex-wrap justify-between gap-3">
        <Link className="font-semibold" to="/seasons">
          {s.name} <ArrowRight className="inline" size={16} />
        </Link>
        <span className="text-xs text-emerald-100">{data.today}</span>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 my-5">
        {[
          ['Picked today', kg + ' kg'],
          ['Season total', s.totals.picked + ' kg'],
          [
            'To target',
            amount(Math.max(0, s.target - s.totals.picked)) + ' kg',
          ],
          [
            'Recorded cost today',
            money(today.reduce((n, x) => n + (x.paise || 0), 0) / 100),
          ],
        ].map(([k, v]) => (
          <div key={k}>
            <div className="text-xs text-emerald-100">{k}</div>
            <strong className="text-xl">{v}</strong>
          </div>
        ))}
      </div>
      <div className="border-t border-white/20 pt-4 grid md:grid-cols-2 gap-4 text-sm">
        <div>
          <b>Field priorities</b>
          {tasks.slice(0, 4).map((x) => (
            <Link
              className="block mt-2 text-emerald-100"
              key={x.id}
              to={'/estate/sections/' + x.id}
            >
              {x.name} &middot;{' '}
              {x.pending_reanalysis
                ? 'Take new samples'
                : x.active_operation?.status === 'in_progress'
                  ? x.workflow_stage
                  : x.harvest_priority}
            </Link>
          ))}
          {!tasks.length && <p>No urgent field checks.</p>}
        </div>
        <div>
          <b>Upcoming and overdue</b>
          {plans.slice(0, 4).map((x) => (
            <p className="mt-2 text-emerald-100" key={x.id}>
              {x.day} &middot;{' '}
              {s.sections.find((b) => b.id === x.section_id)?.name} &middot;{' '}
              {x.name} ({x.people})
            </p>
          ))}
          {!plans.length && (
            <Link to="/seasons" className="block mt-2">
              Plan the next shift
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}

export function Seasons() {
  const { data, load, error, fail } = useSeasons();
  const [chosen, choose] = useState(0);
  const [tab, setTab] = useState(0);
  const [method, setMethod] = useState('piece');
  const [busy, wait] = useState(false);
  const [message, notify] = useState('');
  const [logId, setLog] = useState(0);
  const [reschedule, move] = useState<Entry>();
  const s = data?.seasons.find((x) => x.id === chosen) || data?.seasons[0];
  const live = s && !s.closed;
  const available = s?.entries.filter((x) => !x.void) || [];
  const logs = s?.logs || [];
  const log = logs.find((x) => x.id === logId) || logs[0];
  const lots = available.filter((x) => x.kind === 'lot');
  const tickets = available.filter((x) => x.kind === 'ticket');
  const stock = (l: Entry) =>
    amount(
      l.kg -
        l.rejected -
        available.filter((x) => x.lot === l.id).reduce((n, x) => n + x.kg, 0),
    );
  const label = (id: number) => s?.sections.find((x) => x.id === id)?.name;
  const action = async (
    kind: string,
    values: Record<string, unknown> = {},
    form?: HTMLFormElement,
  ) => {
    if (busy) return;
    if (
      ['close', 'finish', 'pay', 'approve', 'cancel'].includes(kind) &&
      !window.confirm(
        kind === 'close'
          ? 'Archive this season permanently? Check all wages and expenses first.'
          : 'Confirm ' + kind + '?',
      )
    )
      return;
    wait(true);
    fail('');
    notify('');
    try {
      await fetchJson(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind, season_id: s?.id, ...values }),
      });
      form?.reset();
      if (kind === 'open') {
        choose(0);
        setTab(0);
      }
      move(undefined);
      notify('Saved successfully.');
      await load();
    } catch (e) {
      fail((e as Error).message);
    } finally {
      wait(false);
    }
  };
  function submit(kind: string) {
    return (ev: React.FormEvent<HTMLFormElement>) => {
      ev.preventDefault();
      const form = ev.currentTarget;
      const fd = new FormData(form);
      const values: Record<string, unknown> = {};
      fd.forEach((v, k) => {
        if (v !== '') values[k] = v;
      });
      if (kind === 'ticket' && log)
        Object.assign(values, {
          ref: log.id,
          worker_ids: fd.getAll('worker_ids').map(Number),
          day: log.day,
          section_id: log.section_id,
          method,
        });
      if (kind === 'dispatch')
        values.section_id = lots.find(
          (x) => x.id === Number(values.ref),
        )?.section_id;
      if (kind === 'plan' && reschedule) values.ref = reschedule.id;
      void action(kind, values, form);
    };
  }
  const field = (
    text: string,
    name: string,
    type = 'text',
    value: string | number = '',
    min = 0,
  ) => (
    <label>
      {text}
      <input
        type={type}
        name={name}
        required={name !== 'notes'}
        defaultValue={value}
        min={type === 'number' ? min : undefined}
        step={
          type === 'number'
            ? ['days', 'sample_goal', 'people', 'interval'].includes(name)
              ? 1
              : 0.01
            : undefined
        }
      />
    </label>
  );
  const section = (plan = false) => (
    <label>
      Section
      <select
        name="section_id"
        defaultValue={plan ? reschedule?.section_id : undefined}
        required
      >
        {s?.sections
          .filter((b) => !plan || !s.finished.includes(b.id))
          .map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
      </select>
    </label>
  );
  const day = () => field('Date', 'day', 'date', data.today);
  const notes = () => field('Notes (optional)', 'notes');
  const save = (title: string) => (
    <button className="solid" disabled={busy}>
      {title}
    </button>
  );
  const button = (
    title: string,
    kind: string,
    values: Record<string, unknown>,
  ) => (
    <button type="button" disabled={busy} onClick={() => action(kind, values)}>
      {title}
    </button>
  );
  const history = (kinds: string[]) => {
    const rows = (s?.entries || [])
      .filter((x) => kinds.includes(x.kind))
      .sort((a, b) =>
        kinds.includes('plan') ? a.day.localeCompare(b.day) : b.id - a.id,
      );
    return (
      <div className="divide-y">
        {!rows.length && <p>No entries yet.</p>}
        {rows.map((e) => (
          <div className="entry" key={e.id}>
            <div>
              <strong>{e.name}</strong> &middot; {label(e.section_id)}
              <p>
                {e.day} &middot; {e.kind} #{e.id} {e.status}{' '}
                {e.people && ' / ' + e.people + ' workers'}{' '}
                {e.lot && ' / lot ' + lots.find((l) => l.id === e.lot)?.name}
              </p>
              {e.method && (
                <p>
                  {e.method} &middot; Log #{e.log} &middot; {money(e.base)} base
                  / {money(e.rate)} per kg
                </p>
              )}
              {e.grade && (
                <p>
                  {e.grade} &middot; {e.rejected} kg rejected &middot;{' '}
                  {stock(e)} kg left
                </p>
              )}
              {e.notes && <p>{e.notes}</p>}
              {e.void && (
                <p className="text-red-700">Reversed &middot; {e.void}</p>
              )}
            </div>
            <b>
              {e.kg && e.kg + ' kg '} {e.paise && money(e.paise / 100)}
            </b>
            {live && !e.void && (
              <div className="flex flex-wrap gap-2">
                {e.status === 'pending' &&
                  button('Approve', 'approve', { ref: e.id })}
                {e.status === 'approved' &&
                  button('Mark paid', 'pay', { ref: e.id })}
                {e.status === 'scheduled' && (
                  <>
                    {button('Done', 'done', { ref: e.id })}
                    <button onClick={() => move(e)}>Reschedule</button>
                    {button('Cancel', 'cancel', { ref: e.id })}
                  </>
                )}
                {!['plan', 'correction'].includes(e.kind) &&
                  e.status !== 'paid' && (
                    <button
                      onClick={() => {
                        const notes = prompt(
                          'Why is this entry being reversed?',
                        );
                        if (notes) action('void', { ref: e.id, notes });
                      }}
                    >
                      Reverse
                    </button>
                  )}
              </div>
            )}
          </div>
        ))}
      </div>
    );
  };
  return (
    <main className="season mx-auto max-w-7xl space-y-5 pb-16">
      <header className="flex flex-wrap gap-4 justify-between items-center">
        <div>
          <div className="text-xs font-bold uppercase tracking-widest text-emerald-800">
            Harvest management
          </div>
          <h1 className="text-3xl font-bold">Season book</h1>
        </div>
        {s && (
          <select
            aria-label="Season"
            value={s.id}
            onChange={(e) => {
              choose(+e.target.value);
              move(undefined);
              notify('');
              fail('');
            }}
          >
            {data.seasons.map((x) => (
              <option value={x.id} key={x.id}>
                {x.name} / {x.closed ? 'Archived' : 'Open'}
              </option>
            ))}
          </select>
        )}
      </header>
      {(error || message) && (
        <div
          role="status"
          className={
            'sticky top-2 z-10 rounded-xl shadow p-3 text-sm ' +
            (error
              ? 'bg-rose-50 text-rose-900'
              : 'bg-emerald-50 text-emerald-900')
          }
        >
          {error || message}
        </div>
      )}
      {!data && !error && <p>Loading seasons...</p>}
      {data && !data.seasons.some((x) => !x.closed) && (
        <details className="sheet" open={!s}>
          <summary className="cursor-pointer font-bold">
            Open a new season
          </summary>
          <p>
            Finish outstanding operations first. Only new picking cycles and new
            samples count toward this season. Use zero productivity to learn
            from recorded shifts.
          </p>
          <form onSubmit={submit('open')}>
            {field('Season name', 'name')}
            {field('Production target (kg)', 'target', 'number', '', 0.01)}
            {field('Kg per picker-day', 'rate', 'number', 0)}
            {field('Days to finish a target', 'days', 'number', 1, 1)}
            {field(
              'Photos per section',
              'sample_goal',
              'number',
              3,
              1,
            )}
            {field(
              'Early monitoring interval (days)',
              'interval',
              'number',
              5,
              1,
            )}
            {save('Open season')}
          </form>
        </details>
      )}
      {s && (
        <div className="space-y-5" key={s.id}>
          <section className="bg-estate-950 text-white rounded-2xl p-6">
            <div className="flex justify-between flex-wrap gap-2">
              <h2>{s.name}</h2>
              <span className="text-sm">
                {s.opened} &ndash; {s.closed || 'In progress'}
              </span>
            </div>
            <div className="mt-5 grid grid-cols-2 md:grid-cols-4 gap-3">
              {[
                ['Harvested', s.totals.picked + ' / ' + s.target + ' kg'],
                ['Recorded cost', money(s.totals.cost)],
                [
                  'Cost per kg',
                  s.totals.per_kg === null
                    ? 'No harvest'
                    : money(s.totals.per_kg),
                ],
                ['Awaiting dispatch', s.totals.stock + ' kg'],
              ].map(([k, v]) => (
                <div key={k}>
                  <div className="text-emerald-100 text-xs">{k}</div>
                  <b className="text-lg">{v}</b>
                </div>
              ))}
            </div>
            <progress
              className="w-full mt-5 h-2 accent-amber-400"
              max={s.target}
              value={s.totals.picked}
            />
          </section>
          <nav className="flex flex-wrap gap-2">
            {tabs.map((x, i) => (
              <button
                key={x}
                className={tab === i ? 'solid' : ''}
                onClick={() => {
                  setTab(i);
                  fail('');
                  notify('');
                }}
              >
                {x}
              </button>
            ))}
          </nav>
          {tab === 0 && (
            <section className="sheet">
              <h2>Section progress</h2>
              <p>
                Take at least {s.sample_goal} photos per section. Fresh photos count across uploads.
                Early checks repeat after {s.interval} days or sooner if
                freshness expires. The picking plan uses{' '}
                {s.rate
                  ? s.rate + ' kg per picker-day'
                  : 'historical productivity'}{' '}
                over {s.days} day(s).
              </p>
              {s.sections.map((b) => (
                <div className="entry" key={b.id}>
                  <div>
                    <Link
                      className="font-bold text-emerald-900"
                      to={'/estate/sections/' + b.id}
                    >
                      {b.name}
                    </Link>
                    <p>
                      {b.picked} kg picked &middot; {b.uncollected} kg
                      uncollected &middot; {b.rejected} kg rejected &middot;{' '}
                      {b.dispatched} kg sent
                    </p>
                  </div>
                  <b>{money(b.cost)}</b>
                  {live ? (
                    s.finished.includes(b.id) ? (
                      button('Reopen section', 'reopen', { section_id: b.id })
                    ) : (
                      button('Finish section', 'finish', { section_id: b.id })
                    )
                  ) : (
                    <CheckCircle2 size={20} />
                  )}
                </div>
              ))}
              <p>
                Recorded costs include all unreversed wage estimates and
                expenses.{' '}
                {amount(
                  s.totals.picked - tickets.reduce((sum, t) => sum + t.kg, 0),
                )}{' '}
                kg without picking tickets. Once you use tickets, cover every
                picked kilogram before closing.
              </p>
              {live && (
                <div className="flex flex-wrap gap-4 justify-between items-center">
                  <Link to="/harvest">Manage picking cycles &rarr;</Link>
                  {button('Close and archive season', 'close', {})}
                </div>
              )}
            </section>
          )}
          {tab === 1 && (
            <section className="sheet">
              <h2>
                <CalendarDays className="inline" size={20} /> Work calendar
              </h2>
              <p>
                Reserve headcount for the day. Confirm named workers in Labour
                Optimisation before picking.
              </p>
              {live && (
                <form key={reschedule?.id || 0} onSubmit={submit('plan')}>
                  {section(true)}
                  {field(
                    'Work date',
                    'day',
                    'date',
                    reschedule?.day || data.today,
                  )}
                  {field(
                    'Activity',
                    'name',
                    'text',
                    reschedule?.name || 'Selective picking',
                  )}
                  {field(
                    'Crew size',
                    'people',
                    'number',
                    reschedule?.people || 1,
                    1,
                  )}
                  {field(
                    'Notes (optional)',
                    'notes',
                    'text',
                    reschedule?.notes || '',
                  )}
                  {save(reschedule ? 'Save new schedule' : 'Schedule work')}
                  {reschedule && (
                    <button type="button" onClick={() => move(undefined)}>
                      Discard
                    </button>
                  )}
                </form>
              )}
              {history(['plan'])}
            </section>
          )}
          {tab === 2 && (
            <section className="sheet">
              <h2>Picking tickets</h2>
              <p>
                Estimated {money(s.totals.wages)} &middot; Approved and unpaid{' '}
                {money(s.totals.due)} &middot; Paid {money(s.totals.paid)}
              </p>
              <p>
                Enter agreed amounts. Group pay records one total for the crew.
                Marking paid records an external payment.
              </p>
              {live &&
                (!log ? (
                  <Link to="/harvest">Record a daily harvest first &rarr;</Link>
                ) : (
                  <form onSubmit={submit('ticket')}>
                    <label>
                      Harvest log
                      <select
                        value={log.id}
                        onChange={(e) => setLog(+e.target.value)}
                      >
                        {logs.map((l) => (
                          <option key={l.id} value={l.id}>
                            {l.day} / {label(l.section_id)} /{' '}
                            {amount(
                              l.kg -
                                tickets
                                  .filter((t) => t.log === l.id)
                                  .reduce((n, t) => n + t.kg, 0),
                            )}{' '}
                            kg left
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Payment method
                      <select
                        value={method}
                        onChange={(e) => setMethod(e.target.value)}
                      >
                        <option value="piece">Per kg</option>
                        <option value="daily">Daily</option>
                        <option value="bonus">Base plus per kg</option>
                        <option value="group">Group total</option>
                      </select>
                    </label>
                    <label>
                      Picker
                      {method === 'group' ? 's (Ctrl + click to select)' : ''}
                      <select
                        name="worker_ids"
                        required
                        multiple={method === 'group'}
                      >
                        {data.workers.map((w) => (
                          <option key={w.id} value={w.id}>
                            {w.name} #{w.id}
                          </option>
                        ))}
                      </select>
                    </label>
                    {field('Picked (kg)', 'kg', 'number', '', 0.01)}
                    {method !== 'piece' &&
                      field(
                        method === 'group'
                          ? 'Group amount (INR)'
                          : 'Base (INR)',
                        'base',
                        'number',
                      )}
                    {['piece', 'bonus'].includes(method) &&
                      field('INR per kg', 'rate', 'number')}
                    {notes()}
                    {save('Add ticket')}
                  </form>
                ))}
              {history(['ticket', 'correction'])}
              <h2>Individual productivity</h2>
              <p>
                Only individual weights are attributed to a picker. Group
                weights stay with the group.
              </p>
              {Array.from(
                new Set(
                  tickets
                    .filter((t) => t.method !== 'group')
                    .map((t) => t.worker_ids[0]),
                ),
              ).map((id) => {
                const items = tickets.filter(
                  (t) => t.method !== 'group' && t.worker_ids[0] === id,
                );
                const kg = items.reduce((n, t) => n + t.kg, 0);
                const days = new Set(items.map((t) => t.day)).size;
                return (
                  <div className="entry" key={id}>
                    <b>{items[0].name}</b>
                    <span>
                      {amount(kg)} kg over {days} day(s)
                    </span>
                    <b>{amount(kg / days)} kg/day</b>
                  </div>
                );
              })}
            </section>
          )}
          {tab === 3 && (
            <section className="sheet">
              <h2>Operating expenses</h2>
              <p>
                Non-wage costs only. Picking tickets already contribute to
                season cost.
              </p>
              {live && (
                <form onSubmit={submit('expense')}>
                  {section()}
                  {day()}
                  {field('Category', 'name')}
                  {field('Amount (INR)', 'amount', 'number', '', 0.01)}
                  {notes()}
                  {save('Record expense')}
                </form>
              )}
              {history(['expense'])}
            </section>
          )}
          {tab === 4 && (
            <section className="sheet">
              <h2>Cherry collection</h2>
              <p>
                {s.totals.uncollected} kg uncollected &middot;{' '}
                {s.totals.rejected} kg rejected &middot; {s.totals.dispatched}{' '}
                kg dispatched
              </p>
              {live && (
                <form onSubmit={submit('lot')}>
                  {section()}
                  {field('Picking date', 'day', 'date', data.today)}
                  {field('Lot code', 'name')}
                  {field('Quality / grade', 'grade')}
                  {field('Gross kg', 'kg', 'number', '', 0.01)}
                  {field('Rejected kg', 'rejected', 'number', 0)}
                  {notes()}
                  {save('Collect lot')}
                </form>
              )}
              {live && lots.some((l) => stock(l) > 0) && (
                <>
                  <h2>Dispatch accepted cherries</h2>
                  <form onSubmit={submit('dispatch')}>
                    <label>
                      Lot
                      <select name="ref">
                        {lots
                          .filter((l) => stock(l) > 0)
                          .map((l) => (
                            <option key={l.id} value={l.id}>
                              {l.name} / {stock(l)} kg left
                            </option>
                          ))}
                      </select>
                    </label>
                    {day()}
                    {field('Destination', 'name')}
                    {field('Net kg', 'kg', 'number', '', 0.01)}
                    {notes()}
                    {save('Record dispatch')}
                  </form>
                </>
              )}
              {history(['lot', 'dispatch'])}
            </section>
          )}
          {tab === 5 && (
            <section className="sheet">
              <h2>Season comparison</h2>
              {data.seasons.map((x) => (
                <div className="entry" key={x.id}>
                  <div>
                    <b>{x.name}</b>
                    <p>
                      {x.totals.picked} kg picked &middot;{' '}
                      {amount((100 * x.totals.picked) / x.target)}% of target
                      &middot; {x.totals.rejected} kg rejected
                    </p>
                  </div>
                  <span>{money(x.totals.cost)} recorded</span>
                  <strong>
                    {x.totals.per_kg === null
                      ? 'No harvest'
                      : money(x.totals.per_kg) + ' / kg'}
                  </strong>
                </div>
              ))}
              <button onClick={() => window.print()}>Print comparison</button>
              <button
                onClick={() => {
                  const rows = [
                    [
                      'Season',
                      'Section',
                      'Picked kg',
                      'Rejected kg',
                      'Dispatched kg',
                      'Stock kg',
                      'Wages INR',
                      'Paid INR',
                      'Expenses INR',
                      'Cost INR',
                    ],
                    ...data.seasons.flatMap((season) =>
                      season.sections.map((b) => [
                        season.name,
                        b.name,
                        b.picked,
                        b.rejected,
                        b.dispatched,
                        b.stock,
                        b.wages,
                        b.paid,
                        b.expenses,
                        b.cost,
                      ]),
                    ),
                  ];
                  const csv = rows
                    .map((row) =>
                      row
                        .map(
                          (x) =>
                            '"' +
                            String(x)
                              .replace(/^[=+@-]/, "'$&")
                              .replace(/"/g, '""') +
                            '"',
                        )
                        .join(','),
                    )
                    .join('\r\n');
                  const link = document.createElement('a');
                  link.href = URL.createObjectURL(
                    new Blob([csv], { type: 'text/csv;charset=utf-8' }),
                  );
                  link.download = 'harvest-seasons.csv';
                  link.click();
                  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
                }}
              >
                Download section totals (CSV)
              </button>
            </section>
          )}
        </div>
      )}
    </main>
  );
}
