import { useState } from 'preact/hooks';
import { useStore } from '../lib/store';
import { sortFlights, sum, typeName } from '../lib/stats';
import { pairedWith } from '../lib/trips';
import { hm, MON, daysAgo } from '../lib/time';
import { Page, Chips, Empty, Sect, Group, Row, day, go } from '../components/ui';
import type { Flight } from '../lib/types';

// remembered while the app is open, so coming back from a flight keeps your search
const mem = { q: '', year: 'all', filter: 'all' };
const FILTERS: [string, string][] = [['all', 'All'], ['ldg', 'Landings'], ['note', 'Notes'], ['star', 'Starred']];
const mon = (k: string) => MON[+k.slice(5, 7) - 1][0] + MON[+k.slice(5, 7) - 1].slice(1).toLowerCase();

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
  if (ql) fs = fs.filter(f => [f.from, f.to, `${f.from}-${f.to}`, f.reg, f.flt, 'ek' + +f.flt, typeName(f.type, s.settings), f.note, ...(f.tags || []), ...(f.crew || []).map(c => c.name)]
    .join(' ').toLowerCase().includes(ql));

  // roster flights not logged yet
  const norm = (x: string) => (x || '').replace(/\D/g, '').replace(/^0+/, '');
  const logged = (r: { id: string; flt: string; from: string; to: string; date: string }) => !!s.flights[r.id] ||
    all.some(f => norm(f.flt) === norm(r.flt) && f.from === r.from && f.to === r.to && Math.abs(Date.parse(f.date) - Date.parse(r.date)) <= 864e5);
  const upcoming = Object.values(s.roster).filter(r => !logged(r)).sort((a, b) => (a.date + a.std).localeCompare(b.date + b.std));
  const shown = [...upcoming.filter(r => r.date < daysAgo(3)), ...upcoming.filter(r => r.date >= daysAgo(3)).slice(0, 4)];

  const groups: [string, Flight[]][] = [];
  for (const f of fs) {
    const k = f.date.slice(0, 7);
    if (!groups.length || groups[groups.length - 1][0] !== k) groups.push([k, []]);
    groups[groups.length - 1][1].push(f);
  }
  const sub = (f: Flight) => {
    const parts: string[] = [day(f.date)];
    const capt = pairedWith(f, meId).find(c => c.rank === 'CA');
    if (fields.includes('flt') && f.flt) parts.push('EK' + +f.flt);
    if (fields.includes('reg') && f.reg) parts.push(f.reg);
    if (fields.includes('times') && f.atd) parts.push(`${f.atd}z`);
    if (fields.includes('captain') && capt) parts.push(capt.name);
    if (fields.includes('tags') && f.tags?.length) parts.push(f.tags.map(t => '#' + t).join(' '));
    return parts.join(' · ');
  };

  return (
    <Page title="Flights" actions={<a class="tbtn bold" href="#/edit-flight/new">Log</a>}>
      {!q && year === 'all' && filter === 'all' && shown.length ? <>
        <Sect title="To log" />
        <Group>{shown.map(r => (
          <Row key={r.id} onClick={() => go('#/edit-flight/r:' + encodeURIComponent(r.id))} k={`${r.from} → ${r.to}`} s={`EK${+r.flt} · ${day(r.date)} · ${r.std}z`}
            right={<span class="acc" style={{ fontWeight: 600 }}>Log</span>} />))}
        </Group>
      </> : null}
      <input type="search" class="search" style={{ marginTop: '16px' }} placeholder="Search" value={q} onInput={e => setQ((e.target as HTMLInputElement).value)} />
      <Chips options={[['all', 'All years'], ...years.map(y => [y, y] as [string, string])]} value={year} onChange={setYear} />
      <Chips options={FILTERS} value={filter} onChange={setFilter} />
      {!fs.length ? <Empty>No flights</Empty> : groups.map(([k, g]) => (
        <div key={k}>
          <Sect title={`${mon(k)} ${k.slice(0, 4)}`} right={<span>{hm(sum(g, f => f.block))}</span>} />
          <Group>{g.map(f => (
            <Row key={f.id} href={'#/flight/' + encodeURIComponent(f.id)}
              left={f.ldg ? <span class="dot acc" title="Landing" /> : <span class="dot" style={{ visibility: 'hidden' }} />}
              k={<>{f.from} → {f.to}{f.star ? <span class="acc"> ★</span> : null}</>} s={sub(f)}
              v={<span style={{ color: 'var(--text)' }}>{hm(f.block)}</span>} />))}
          </Group>
        </div>
      ))}
    </Page>
  );
}
