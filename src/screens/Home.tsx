import { useStore } from '../lib/store';
import { HOME_CARDS } from '../lib/config';
import { computeStats, countBy, sortFlights, sum, sortByDate, recency } from '../lib/stats';
import { buildTrips, tripsWith, visits } from '../lib/trips';
import { hm, fmtDate, today, daysBetween, MON } from '../lib/time';
import { Page, Card, Empty } from '../components/ui';
import { ImportButton } from '../components/ImportButton';

export function homeCards(saved: { id: string; hidden?: boolean }[]) {
  // cards added in later versions show up at the end automatically
  const known = saved.filter(c => HOME_CARDS[c.id]);
  for (const id of Object.keys(HOME_CARDS)) if (!known.find(c => c.id === id)) known.push({ id });
  return known;
}

const Rank = (p: { rows: [string, number | string, string?][] }) => (
  <div class="rank">{p.rows.map(([k, v, href]) => href
    ? <a key={k} class="row" href={href}><span>{k}</span><span class="muted">{v}</span></a>
    : <div key={k} class="row"><span>{k}</span><span class="muted">{v}</span></div>)}</div>
);

export function Home() {
  const s = useStore();
  const flights = sortFlights(s.flights);
  const prior = Object.values(s.prior);
  const sims = sortByDate(s.sims);
  const meId = s.settings.me?.id;
  if (!flights.length && !prior.length && !sims.length) {
    return <Page title="Logbook"><Card><Empty>
      <p><b>No flights yet.</b></p>
      <p>Download the CrewLog Flight Time Report (and the Training record if you want sims) from the EK portal, then import them here.</p>
      <ImportButton />
    </Empty></Card></Page>;
  }
  const st = computeStats(flights, prior, sims, s.settings);
  const rn = recency(flights);
  const trips = buildTrips(flights, s.settings.base || 'DXB');
  const planned = sum(Object.values(s.roster).filter(r => r.month === st.month), r => r.block);
  const pct = (a: number, b: number) => `${Math.min(100, (a / Math.max(b, 1)) * 100)}%`;
  const rnRow = (label: string, r: ReturnType<typeof recency>['d45']) => {
    const left = r.until ? daysBetween(today(), r.until) : null;
    const cls = !r.ok ? 'bad' : left! <= 10 ? 'warn' : 'good';
    return <div class={'stat ' + cls}>
      <span class="lbl">{label}</span>
      <b>{Math.min(r.tko, r.ldg)} / {r.need}</b>
      <span class="lbl">{r.ok ? `valid until ${fmtDate(r.until)} · ${left} days` : 'not current'}</span>
    </div>;
  };
  const years = countBy(flights, f => f.date.slice(0, 4)).map(([y]) => y).sort();
  const yb = years.map(y => [y, sum(flights.filter(f => f.date.startsWith(y)), f => f.block)] as const);
  const maxY = Math.max(1, ...yb.map(x => x[1]));

  const cards: Record<string, () => preact.JSX.Element> = {
    totals: () => <Card class="hero">
      <div><div class="lbl">Total time</div><div class="big">{hm(st.total)}</div>
        <div class="lbl">{st.priorMin ? `${hm(st.priorMin)} prior + ${hm(st.block)} EK` : `${st.sectors} sectors · ${st.ldg} landings`}</div></div>
      <div><div class="lbl">{MON[+st.month.slice(5) - 1]} {st.month.slice(0, 4)}</div>
        <div class="big">{hm(st.monthBlock)}{planned ? <small> / {hm(planned)}</small> : null}</div>
        {planned ? <div class="meter"><i style={{ width: pct(st.monthBlock, planned) }} /></div> : <div class="lbl">no roster loaded for this month</div>}
      </div>
    </Card>,
    recent: () => <Card title="Last 365 days">
      <div class="lbl">In-seat (stick) vs 900 limit</div>
      <div class="big sm">{hm(st.d365stick)} <small>/ 900:00</small></div>
      <div class={'meter ' + (st.d365stick > 850 * 60 ? 'bad' : st.d365stick > 800 * 60 ? 'warn' : '')}><i style={{ width: pct(st.d365stick, 900 * 60) }} /></div>
      <div class="lbl">{hm(900 * 60 - st.d365stick)} left · block {hm(st.d365)}</div>
    </Card>,
    recency: () => <Card title="RNCY"><div class="grid">
      {rnRow('45 days (1 T/O + 1 LDG)', rn.d45)}
      {rnRow('90 days (3 T/O + 3 LDG)', rn.d90)}
      <div class="stat"><span class="lbl">Last landing</span><b>{rn.lastLdg ? fmtDate(rn.lastLdg) : 'none'}</b></div>
    </div></Card>,
    typeRole: () => <Card title="Time by type and role"><table class="tbl">
      <thead><tr><th>Type</th><th>Role</th><th>Block</th><th>Sectors</th><th>Ldg</th></tr></thead>
      <tbody>{st.typeRole.map(r => <tr key={r.type + r.role}><td>{r.type}</td><td>{r.role}</td><td>{hm(r.block)}</td><td>{r.sectors || ''}</td><td>{r.ldg || ''}</td></tr>)}</tbody>
    </table></Card>,
    training: () => <Card title="Sims and checks" right={<a href="#/training">All ›</a>}><div class="grid">
      <div class="stat"><span class="lbl">Sim sessions</span><b>{st.simCount}</b></div>
      <div class="stat"><span class="lbl">Sim time</span><b>{hm(st.simMin)}</b></div>
      <div class="stat"><span class="lbl">Last sim</span><b>{st.lastSim ? fmtDate(st.lastSim) : 'none'}</b></div>
      <div class="stat"><span class="lbl">Checks</span><b>{Object.keys(s.events).length}</b></div>
    </div></Card>,
    byYear: () => <Card title="Block by year" class="bars">
      {yb.map(([y, m]) => <div key={y} class="row"><span>{y}</span><div class="bar" style={{ width: `${(m / maxY) * 100}%` }} /><span>{hm(m)}</span></div>)}
    </Card>,
    destinations: () => <Card title="Top destinations" right={<span class="lbl">visits</span>}><Rank rows={Object.entries(visits(trips)).sort((a, b) => b[1] - a[1]).slice(0, 8)} /></Card>,
    crew: () => <Card title="Most flown with" right={<span class="lbl">trips</span>}><Rank rows={Object.entries(tripsWith(trips, meId)).sort((a, b) => b[1] - a[1]).slice(0, 8)
      .map(([id, n]) => [s.pilots[id]?.name || id, n, '#/pilot/' + id])} /></Card>,
    tails: () => <Card title="Tails"><Rank rows={countBy(flights, f => f.reg).slice(0, 8)} /></Card>,
  };
  const visible = homeCards(s.settings.homeCards).filter(c => !c.hidden && cards[c.id]);
  return (
    <Page title="Logbook" actions={<a class="btn sm" href="#/layout">Edit</a>}>
      <div class="masonry">{visible.map(c => <div key={c.id} class={'mcard ' + (c.id === 'totals' ? 'wide' : '')}>{cards[c.id]()}</div>)}</div>
    </Page>
  );
}
