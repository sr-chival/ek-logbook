import { useState } from 'preact/hooks';
import { useStore } from '../lib/store';
import { sortFlights, sum, typeName } from '../lib/stats';
import { pairedWith } from '../lib/trips';
import { hm, MON, daysAgo } from '../lib/time';
import { SlidersHorizontal, Check } from 'lucide-preact';
import { Page, Empty, Sect, Group, Row, day, go, FltNo } from '../components/ui';
import { lightMap, fltKey } from '../lib/fltRating';
import { crewType } from '../lib/stats';
import { buildTrips, turnarounds } from '../lib/trips';
import TZ from '../data/airportTz.json';

const AIRPORTS = new Set(Object.keys(TZ as Record<string, string>));
import type { Flight } from '../lib/types';

// remembered while the app is open, so coming back from a flight keeps your search
const mem = { q: '', year: 'all', filter: 'all' };
const FILTERS: [string, string][] = [['all', 'All flights'], ['ldg', 'My landings'], ['ULR', 'ULR'], ['3P', '3 pilot'], ['Turn', 'Turnarounds'], ['Layover', 'Layovers'], ['note', 'With notes'], ['star', 'Starred']];
const mon = (k: string) => MON[+k.slice(5, 7) - 1][0] + MON[+k.slice(5, 7) - 1].slice(1).toLowerCase();

export function Flights() {
  const s = useStore();
  const [q, setQ] = useState(mem.q);
  const [year, setYear] = useState(mem.year);
  const [filter, setFilter] = useState(mem.filter);
  const [open, setOpen] = useState(false);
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
  const trips = buildTrips(all, s.settings.base || 'DXB');
  const turns = turnarounds(trips);
  const ct = (f: Flight) => crewType(f, turns);
  if (['ULR', '3P', 'Turn', 'Layover'].includes(filter)) fs = fs.filter(f => ct(f) === filter);
  // every word must match: "ek7" or "7" = that exact flight number, "jed" = that airport exactly, anything else = text search
  if (ql) {
    const words = ql.split(/\s+/).filter(w => w !== 'ek');
    fs = fs.filter(f => words.every(w => {
      const num = w.match(/^(?:ek)?0*(\d+)$/);
      if (num) return +f.flt === +num[1];
      if (/^[a-z]{3}$/.test(w) && (f.from.toLowerCase() === w || f.to.toLowerCase() === w)) return true;
      if (/^[a-z]{3}$/.test(w) && AIRPORTS.has(w.toUpperCase())) return false;
      return [f.reg, typeName(f.type, s.settings), f.note, ...(f.tags || []), ...(f.crew || []).map(c => c.name), f.date].join(' ').toLowerCase().includes(w);
    }));
  }
  const active = (year !== 'all' ? 1 : 0) + (filter !== 'all' ? 1 : 0);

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
  const lights = lightMap(s.places);
  const sub = (f: Flight) => {
    const parts: string[] = [day(f.date)];
    const capt = pairedWith(f, meId).find(c => c.rank === 'CA');
    const fl = fields.includes('flt') && f.flt;
    if (fields.includes('reg') && f.reg) parts.push(f.reg);
    if (fields.includes('times') && f.atd) parts.push(`${f.atd}z`);
    if (fields.includes('captain') && capt) parts.push(capt.name);
    if (fields.includes('tags') && f.tags?.length) parts.push(f.tags.map(t => '#' + t).join(' '));
    const rest = parts.join(' · ');
    return fl ? <><FltNo flt={f.flt} light={lights[fltKey(f.flt)]} /> · {rest}</> : rest;
  };

  return (
    <Page title="Flights" actions={<a class="tbtn bold" href="#/edit-flight/new">Log</a>}>
      <div class="searchbar">
        <input type="search" placeholder="Search EK7, JED, name, reg" value={q} onInput={e => setQ((e.target as HTMLInputElement).value)} />
        <button class="fbtn" onClick={() => setOpen(!open)}><SlidersHorizontal size={18} />{active ? <span class="count">{active}</span> : null}</button>
      </div>
      {open ? <>
        <Group>{FILTERS.map(([k, l]) => <Row key={k} k={l} onClick={() => setFilter(k)} right={filter === k ? <Check size={20} class="acc" /> : null} />)}</Group>
        <Sect title="Year" />
        <Group>{[['all', 'All years'], ...years.map(y => [y, y])].map(([k, l]) => <Row key={k} k={l} onClick={() => setYear(k)} right={year === k ? <Check size={20} class="acc" /> : null} />)}</Group>
        <div class="sect" style={{ justifyContent: 'center' }}><button onClick={() => { setYear('all'); setFilter('all'); setOpen(false); }}>{active ? 'Clear' : 'Done'}</button></div>
      </> : null}
      {!q && year === 'all' && filter === 'all' && !open && shown.length ? <>
        <Sect title="To log" />
        <Group>{shown.map(r => (
          <Row key={r.id} onClick={() => go('#/edit-flight/r:' + encodeURIComponent(r.id))} k={`${r.from} → ${r.to}`} s={<><FltNo flt={r.flt} light={lights[fltKey(r.flt)]} /> · {day(r.date)} · {r.std}z</>}
            right={<span class="acc" style={{ fontWeight: 600 }}>Log</span>} />))}
        </Group>
      </> : null}
      {q || active ? <div class="lbl" style={{ margin: '12px 16px 0' }}>{fs.length} flights · {hm(sum(fs, f => f.block))}</div> : null}
      {!fs.length ? <Empty>No flights</Empty> : groups.map(([k, g]) => (
        <div key={k}>
          <Sect title={`${mon(k)} ${k.slice(0, 4)}`} right={<span>{hm(sum(g, f => f.block))}</span>} />
          <Group>{g.map(f => (
            <Row key={f.id} href={'#/flight/' + encodeURIComponent(f.id)}
              left={f.ldg ? <span class="dot acc" title="Landing" /> : <span class="dot" style={{ visibility: 'hidden' }} />}
              k={<>{f.from} → {f.to}{f.star ? <span class="acc"> ★</span> : null}{ct(f) !== 'Layover' ? <span class="pill" style={{ marginLeft: '8px' }}>{ct(f) === 'Turn' ? 'Turn' : ct(f)}</span> : null}</>} s={sub(f)}
              v={<span style={{ color: 'var(--text)' }}>{hm(f.block)}</span>} />))}
          </Group>
        </div>
      ))}
    </Page>
  );
}
