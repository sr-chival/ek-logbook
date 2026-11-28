import { useState } from 'preact/hooks';
import { useStore } from '../lib/store';
import { sortFlights, sum, captainOf, typeName } from '../lib/stats';
import { hm, MON, fmtDate, daysAgo } from '../lib/time';
import { Page, Chips, Empty } from '../components/ui';
import type { Flight } from '../lib/types';

// remembered while the app is open, so coming back from a flight keeps your search
const mem = { q: '', year: 'all', filter: 'all' };

const FILTERS: [string, string][] = [['all', 'All'], ['ldg', 'My landings'], ['note', 'With notes'], ['star', 'Starred'], ['sdc', 'Special duty'], ['manual', 'Manual']];

export function Flights() {
  const s = useStore();
  const [q, setQ] = useState(mem.q);
  const [year, setYear] = useState(mem.year);
  const [filter, setFilter] = useState(mem.filter);
  Object.assign(mem, { q, year, filter });
  const meId = s.settings.me?.id;
  const fields = s.settings.listFields;
  const all = sortFlights(s.flights);
  const years = [...new Set(all.map(f => f.date.slice(0, 4)))].sort().reverse();

  const ql = q.toLowerCase().trim();
  let fs = all.filter(f => year === 'all' || f.date.startsWith(year));
  if (filter === 'ldg') fs = fs.filter(f => f.ldg);
  if (filter === 'note') fs = fs.filter(f => f.note);
  if (filter === 'star') fs = fs.filter(f => f.star);
  if (filter === 'sdc') fs = fs.filter(f => f.sdc?.length);
  if (filter === 'manual') fs = fs.filter(f => f.src === 'manual');
  if (ql) fs = fs.filter(f => [f.from, f.to, `${f.from}-${f.to}`, f.reg, f.flt, 'ek' + f.flt, typeName(f.type, s.settings), f.note, ...(f.tags || []), ...(f.sdc || []), ...(f.crew || []).map(c => c.name)]
    .join(' ').toLowerCase().includes(ql));

  // roster flights that have not been logged yet (from 5 days ago onwards, plus any older ones still waiting)
  const norm = (x: string) => (x || '').replace(/\D/g, '').replace(/^0+/, '');
  const logged = (r: { id: string; flt: string; from: string; to: string; date: string }) => !!s.flights[r.id] ||
    all.some(f => norm(f.flt) === norm(r.flt) && f.from === r.from && f.to === r.to && Math.abs(Date.parse(f.date) - Date.parse(r.date)) <= 864e5);
  const upcoming = Object.values(s.roster).filter(r => !logged(r)).sort((a, b) => (a.date + a.std).localeCompare(b.date + b.std));
  const due = upcoming.filter(r => r.date < daysAgo(5));
  const next = upcoming.filter(r => r.date >= daysAgo(5)).slice(0, 6);
  const rosterRow = (r: typeof upcoming[number]) => (
    <a key={r.id} class="li planned" href={'#/edit-flight/r:' + encodeURIComponent(r.id)}>
      <div class="date"><b>{+r.date.slice(8)}</b><span>{MON[+r.date.slice(5, 7) - 1]}</span></div>
      <div class="main"><div class="t">{r.from} → {r.to}</div><div class="s">EK{r.flt} · {r.std}-{r.sta}z · planned</div></div>
      <div class="r"><div class="t">{hm(r.block)}</div><div class="s acc">Log ›</div></div>
    </a>);

  const groups: [string, Flight[]][] = [];
  for (const f of fs) {
    const k = f.date.slice(0, 7);
    if (!groups.length || groups[groups.length - 1][0] !== k) groups.push([k, []]);
    groups[groups.length - 1][1].push(f);
  }

  const sub = (f: Flight) => {
    const parts: string[] = [];
    const c = captainOf(f, meId);
    if (fields.includes('flt') && f.flt) parts.push('EK' + f.flt);
    if (fields.includes('reg') && f.reg) parts.push(f.reg);
    if (fields.includes('times') && f.atd) parts.push(`${f.atd}-${f.ata}z`);
    if (fields.includes('captain') && c) parts.push(c.name);
    if (fields.includes('sdc') && f.sdc?.length) parts.push(f.sdc.join(','));
    if (fields.includes('tags') && f.tags?.length) parts.push(f.tags.map(t => '#' + t).join(' '));
    return parts.join(' · ');
  };

  return (
    <Page title="Flights" actions={<a class="btn sm pri" href="#/edit-flight/new">+ Log</a>}>
      {!q && year === 'all' && filter === 'all' && (due.length || next.length) ? <>
        <div class="month"><span>From roster</span><span>{due.length ? `${due.length} not logged since ${fmtDate(due[0].date)}` : ''}</span></div>
        <div class="list">{[...due, ...next].map(rosterRow)}</div>
      </> : null}
      <input type="search" class="search" placeholder="Search route, reg, flight, crew, notes, tags" value={q} onInput={e => setQ((e.target as HTMLInputElement).value)} />
      <Chips options={[['all', 'All years'], ...years.map(y => [y, y] as [string, string])]} value={year} onChange={setYear} />
      <Chips options={FILTERS} value={filter} onChange={setFilter} />
      {fs.length ? <div class="lbl" style={{ margin: '4px 4px 0' }}>{fs.length} flights · {hm(sum(fs, f => f.block))} block</div> : null}
      {!fs.length ? <Empty>No flights</Empty> : groups.map(([k, g]) => (
        <div key={k}>
          <div class="month"><span>{MON[+k.slice(5) - 1]} {k.slice(0, 4)}</span><span>{hm(sum(g, f => f.block))} · {g.length}</span></div>
          <div class="list">{g.map(f => (
            <a key={f.id} class="li" href={'#/flight/' + encodeURIComponent(f.id)}>
              <div class="date"><b>{+f.date.slice(8)}</b><span>{MON[+f.date.slice(5, 7) - 1]}</span></div>
              <div class="main">
                <div class="t">{f.from} → {f.to} {f.star ? <span class="acc">★</span> : null}{f.note ? <span class="dot" /> : null}</div>
                <div class="s">{sub(f)}</div>
              </div>
              <div class="r"><div class="t">{hm(f.block)}</div>
                <div class="s">{fields.includes('stick') && f.stick !== f.block ? hm(f.stick) + ' stick ' : ''}{f.ldg ? 'LDG' : f.tko ? 'T/O' : ''}</div></div>
            </a>))}
          </div>
        </div>
      ))}
    </Page>
  );
}
