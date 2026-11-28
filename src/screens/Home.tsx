import { useStore } from '../lib/store';
import { HOME_CARDS } from '../lib/config';
import { computeStats, countBy, sortFlights, sum, others, sortByDate } from '../lib/stats';
import { hm, fmtDate, today, daysBetween } from '../lib/time';
import { Page, Card, Empty } from '../components/ui';
import { ImportButton } from '../components/ImportButton';
import SDC from '../data/sdc.json';

const sdc = SDC as Record<string, string>;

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
  const left = st.lapse ? daysBetween(today(), st.lapse) : null;
  const rc = st.ldg90 >= 3 ? (left! <= 14 ? 'warn' : 'good') : 'bad';
  const years = countBy(flights, f => f.date.slice(0, 4)).map(([y]) => y).sort();
  const yb = years.map(y => [y, sum(flights.filter(f => f.date.startsWith(y)), f => f.block)] as const);
  const maxY = Math.max(1, ...yb.map(x => x[1]));

  const cards: Record<string, () => preact.JSX.Element> = {
    totals: () => <Card class="hero">
      <div><div class="lbl">Total time</div><div class="big">{hm(st.total)}</div>
        <div class="lbl">{st.priorMin ? `${hm(st.priorMin)} prior + ${hm(st.block)} EK` : 'block'}</div></div>
      <div><div class="lbl">EK stick</div><div class="big">{hm(st.stick)}</div>
        <div class="lbl">{st.sectors} sectors · {st.ldg} landings</div></div>
    </Card>,
    recent: () => <Card title="Recent"><div class="grid">
      {[['7 days', st.d7], ['28 days', st.d28], ['365 days', st.d365], ['This year', st.ytd]].map(([l, v]) =>
        <div key={l} class="stat"><span class="lbl">{l}</span><b>{hm(v as number)}</b></div>)}
    </div></Card>,
    recency: () => <Card title="Landing recency"><div class="grid">
      <div class={'stat ' + rc}><span class="lbl">Landings, 90 days</span><b>{st.ldg90} / 3</b></div>
      <div class="stat"><span class="lbl">Last landing</span><b>{st.lastLdg ? fmtDate(st.lastLdg) : 'none'}</b></div>
      <div class={'stat ' + rc}><span class="lbl">Lapses</span><b>{st.lapse ? fmtDate(st.lapse) : 'n/a'}</b>
        <span class="lbl">{left != null ? (left < 0 ? 'lapsed' : `${left} days`) : ''}</span></div>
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
    destinations: () => <Card title="Top destinations"><Rank rows={countBy(flights, f => (f.to !== 'DXB' ? f.to : null)).slice(0, 8)} /></Card>,
    crew: () => <Card title="Most flown with"><Rank rows={countBy(flights, f => others(f, meId).map(c => c.id)).slice(0, 8)
      .map(([id, n]) => [s.pilots[id]?.name || id, n, '#/pilot/' + id])} /></Card>,
    tails: () => <Card title="Tails"><Rank rows={countBy(flights, f => f.reg).slice(0, 8)} /></Card>,
    sdc: () => <Card title="Special duties"><Rank rows={countBy(flights, f => f.sdc).slice(0, 8).map(([k, v]) => [sdc[k] ? `${k} · ${sdc[k]}` : k, v])} /></Card>,
  };
  const visible = homeCards(s.settings.homeCards).filter(c => !c.hidden && cards[c.id]);
  return (
    <Page title="Logbook" actions={<a class="btn sm" href="#/layout">Edit</a>}>
      <div class="masonry">{visible.map(c => <div key={c.id} class={'mcard ' + (c.id === 'totals' ? 'wide' : '')}>{cards[c.id]()}</div>)}</div>
    </Page>
  );
}
