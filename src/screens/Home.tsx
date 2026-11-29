import { ChevronRight } from 'lucide-preact';
import { useStore } from '../lib/store';
import { HOME_CARDS } from '../lib/config';
import { computeStats, countBy, sortFlights, sum, sortByDate, recency } from '../lib/stats';
import { buildTrips, tripsWith, visits } from '../lib/trips';
import { hm, today, daysBetween, daysAgo, MON } from '../lib/time';
import { Page, Empty, FltNo } from '../components/ui';
import { lightMap, fltKey } from '../lib/fltRating';
import { ImportButton } from '../components/ImportButton';
import type { ComponentChildren } from 'preact';
import { sortedExpiries, ExpiryRow } from './Expiries';

export function homeCards(saved: { id: string; hidden?: boolean }[]) {
  // cards added in later versions appear in their default position
  const known = saved.filter(c => HOME_CARDS[c.id]);
  Object.keys(HOME_CARDS).forEach((id, i) => { if (!known.find(c => c.id === id)) known.splice(Math.min(i, known.length), 0, { id }); });
  return known;
}

const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const short = (iso: string) => `${DOW[new Date(iso + 'T00:00:00Z').getUTCDay()]} ${+iso.slice(8)} ${MON[+iso.slice(5, 7) - 1][0]}${MON[+iso.slice(5, 7) - 1].slice(1).toLowerCase()}`;
const pct = (a: number, b: number) => `${Math.min(100, (a / Math.max(b, 1)) * 100)}%`;

const Sect = (p: { title: string; right?: ComponentChildren }) => <div class="sect"><span>{p.title}</span>{p.right}</div>;
const Rows = (p: { rows: [string, string | number, string?][] }) => (
  <div class="group">{p.rows.map(([k, v, href]) => href
    ? <a key={k} class="row" href={href}><span class="k">{k}</span><span class="v">{v}</span><ChevronRight class="chev" size={18} /></a>
    : <div key={k} class="row"><span class="k">{k}</span><span class="v">{v}</span></div>)}</div>
);

export function Home() {
  const s = useStore();
  const flights = sortFlights(s.flights);
  const prior = Object.values(s.prior);
  const sims = sortByDate(s.sims);
  const meId = s.settings.me?.id;
  if (!flights.length && !prior.length && !sims.length) {
    return <Page title="Logbook"><Empty>
      <p>Import your EK Flight Time Report to start.</p>
      <ImportButton />
    </Empty></Page>;
  }
  const st = computeStats(flights, prior, sims, s.settings);
  const rn = recency(flights);
  const trips = buildTrips(flights, s.settings.base || 'DXB');
  const planned = sum(Object.values(s.roster).filter(r => r.month === st.month), r => r.block);
  const norm = (x: string) => (x || '').replace(/\D/g, '').replace(/^0+/, '');
  const next = Object.values(s.roster)
    .filter(r => r.date >= daysAgo(3) && !s.flights[r.id] && !flights.some(f => norm(f.flt) === norm(r.flt) && f.from === r.from && f.to === r.to && Math.abs(Date.parse(f.date) - Date.parse(r.date)) <= 864e5))
    .sort((a, b) => (a.date + a.std).localeCompare(b.date + b.std))[0];
  const lim = st.d365stick > 850 * 60 ? 'bad' : st.d365stick > 800 * 60 ? 'warn' : '';
  const rnRow = (label: string, r: ReturnType<typeof recency>['d45']) => {
    const left = r.until ? daysBetween(today(), r.until) : -1;
    const cls = !r.ok ? 'bad' : left <= 10 ? 'warn' : 'good';
    return <div class="row"><span class={'dot ' + cls} /><span class="k">{label}</span><span class="v">{r.ok ? short(r.until!) : 'Lapsed'}</span></div>;
  };
  const years = countBy(flights, f => f.date.slice(0, 4)).map(([y]) => y).sort().reverse();
  const yb = years.map(y => [y, sum(flights.filter(f => f.date.startsWith(y)), f => f.block)] as const);
  const maxY = Math.max(1, ...yb.map(x => x[1]));

  const cards: Record<string, () => preact.JSX.Element | null> = {
    totals: () => <div class="hero"><div class="n">{hm(st.total)}</div><div class="l">Total time</div></div>,
    recent: () => <>
      <Sect title=" " />
      <div class="group stat2">
        <div><div class="lbl">{MON[+st.month.slice(5) - 1][0] + MON[+st.month.slice(5) - 1].slice(1).toLowerCase()}</div>
          <div class="n">{hm(st.monthBlock)}{planned ? <small> / {hm(planned)}</small> : null}</div>
          {planned ? <div class="meter"><i style={{ width: pct(st.monthBlock, planned) }} /></div> : null}</div>
        <div><div class="lbl">365 days</div>
          <div class="n">{hm(st.d365stick)}<small> / 900</small></div>
          <div class={'meter ' + lim}><i style={{ width: pct(st.d365stick, 900 * 60) }} /></div></div>
      </div>
    </>,
    next: () => next ? <>
      <Sect title="Next flight" />
      <div class="group"><div class="next">
        <div class="k" style={{ flex: 1 }}><a class="route" style={{ color: 'var(--text)', display: 'block' }} href={'#/place/' + (next.to === (s.settings.base || 'DXB') ? next.from : next.to)}>{next.from} → {next.to}</a>
          <div class="when"><FltNo flt={next.flt} light={lightMap(s.places)[fltKey(next.flt)]} /> · {short(next.date)} · {next.std}z</div></div>
        <a class="tbtn" style={{ marginRight: '14px', fontWeight: 600 }} href={next.to === (s.settings.base || 'DXB') ? '#/brief/' + next.from + '/dep' : '#/brief/' + next.to}>Brief</a>
        <a class="btn-pill" href={'#/edit-flight/r:' + encodeURIComponent(next.id)}>Log</a>
      </div></div>
    </> : null,
    recency: () => <>
      <Sect title="RNCY" />
      <div class="group">
        {rnRow('45 days', rn.d45)}
        {rnRow('90 days', rn.d90)}
        <div class="row"><span class="dot" style={{ visibility: 'hidden' }} /><span class="k">Last landing</span><span class="v">{rn.lastLdg ? short(rn.lastLdg) : 'None'}</span></div>
      </div>
    </>,
    expiry: () => {
      const list = sortedExpiries(s).filter(x => x.e.date).slice(0, 4);
      return list.length ? <><Sect title="Expiries" right={<a href="#/expiries">All</a>} />
        <div class="group">{list.map(({ x, e }) => <ExpiryRow key={x.id} x={x} e={e} />)}</div></> : null;
    },
    crew: () => <><Sect title="Most flown with" right={<a href="#/pilots">All</a>} />
      <Rows rows={Object.entries(tripsWith(trips, meId)).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id, n]) => [s.pilots[id]?.name || id, n, '#/pilot/' + id])} /></>,
    destinations: () => <><Sect title="Destinations" right={<a href="#/places">All</a>} />
      <Rows rows={Object.entries(visits(trips)).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([c, n]) => [c, n, '#/place/' + c])} /></>,
    byYear: () => <><Sect title="By year" />
      <div class="group bars">{yb.map(([y, m]) => <div key={y} class="row"><span class="yr">{y}</span><span class="bar"><i style={{ width: pct(m, maxY) }} /></span><span class="v">{hm(m)}</span></div>)}</div></>,
    training: () => sims.length ? <><Sect title="Sims" right={<a href="#/training">All</a>} />
      <Rows rows={[['Sessions', st.simCount], ['Last', st.lastSim ? short(st.lastSim) : 'None']]} /></> : null,
    typeRole: () => <><Sect title="Type" />
      <Rows rows={st.typeRole.map(r => [`${r.type} ${r.role}`, hm(r.block)])} /></>,
    tails: () => <><Sect title="Tails" /><Rows rows={countBy(flights, f => f.reg).slice(0, 5)} /></>,
  };
  const visible = homeCards(s.settings.homeCards).filter(c => !c.hidden && cards[c.id]);
  return (
    <Page title="Logbook" actions={<a class="tbtn bold" href="#/edit-flight/new">Log</a>}>
      {visible.map(c => <div key={c.id}>{cards[c.id]()}</div>)}
      <div class="sect" style={{ justifyContent: 'center', marginTop: '28px' }}><a href="#/layout">Edit home</a></div>
    </Page>
  );
}
