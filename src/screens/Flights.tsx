import { useState } from 'preact/hooks';
import { useStore } from '../lib/store';
import { sortFlights, sum, captainOf, typeName } from '../lib/stats';
import { hm, MON } from '../lib/time';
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
    <Page title="Flights" actions={<a class="btn sm pri" href="#/edit-flight/new">+ Add</a>}>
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
