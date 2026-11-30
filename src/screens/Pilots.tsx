import { useState } from 'preact/hooks';
import { SlidersHorizontal, Check } from 'lucide-preact';
import { useStore } from '../lib/store';
import { Page, Empty, Group, Row, Sect, day } from '../components/ui';
import { buildTrips, tripsWith } from '../lib/trips';
import { useRatingsShown, starText } from '../lib/privacy';
import { gradeLabel } from '../lib/config';
import { flag, countryName } from '../lib/countries';
import { saveSettings } from '../lib/store';

const mem = { q: '', sort: 'count', show: 'CA' };
export function Pilots() {
  const s = useStore();
  const shown = useRatingsShown();
  const [q, setQ] = useState(mem.q);
  const [sort, setSort] = useState(mem.sort);
  const [show, setShow] = useState(mem.show);
  const [open, setOpen] = useState(false);
  Object.assign(mem, { q, sort, show });

  const agg: Record<string, { n: number; last: string }> = {};
  const bump = (id: string, d: string) => { const a = agg[id] || (agg[id] = { n: 0, last: '' }); a.n++; if (d > a.last) a.last = d; };
  const meId = s.settings.me?.id;
  const trips = buildTrips(Object.values(s.flights), s.settings.base || 'DXB');
  // count = trips flown together (paired) + training sessions with them
  for (const [id, n] of Object.entries(tripsWith(trips, meId))) agg[id] = { n, last: '' };
  for (const f of Object.values(s.flights)) for (const c of f.crew || []) { const a = agg[c.id] || (agg[c.id] = { n: 0, last: '' }); if (f.date > a.last) a.last = f.date; }
  for (const x of [...Object.values(s.sims), ...Object.values(s.events)]) if (x.trainer) bump(x.trainer.id, x.date);

  const ql = q.toLowerCase().trim();
  let ps = Object.values(s.pilots).filter(p => p.id !== s.settings.me?.id).map(p => ({ ...p, ...(agg[p.id] || { n: 0, last: '' }) }));
  if (ql) ps = ps.filter(p => [p.name, p.id, p.note, p.grade, countryName(p.nat), ...(p.tags || [])].join(' ').toLowerCase().includes(ql));
  if (!ql && (show === 'CA' || show === 'FO')) ps = ps.filter(p => (p.rank === 'SFO' ? 'FO' : p.rank) === show);
  if (show === 'notes') ps = ps.filter(p => p.note);
  if (show === 'trainers') ps = ps.filter(p => p.grade);
  if (show === 'rated' && shown) ps = ps.filter(p => p.rating);
  const srt = !shown && sort.startsWith('rate') ? 'count' : sort;
  const cmp: Record<string, (a: typeof ps[number], b: typeof ps[number]) => number> = {
    count: (a, b) => b.n - a.n || b.last.localeCompare(a.last),
    recent: (a, b) => b.last.localeCompare(a.last),
    az: (a, b) => a.name.localeCompare(b.name),
    za: (a, b) => b.name.localeCompare(a.name),
    rateHi: (a, b) => (b.rating || 0) - (a.rating || 0) || a.name.localeCompare(b.name),
    nat: (a, b) => (a.nat ? 0 : 1) - (b.nat ? 0 : 1) || countryName(a.nat).localeCompare(countryName(b.nat)) || a.name.localeCompare(b.name),
    staff: (a, b) => (/^\d+$/.test(a.id) ? +a.id : 1e9) - (/^\d+$/.test(b.id) ? +b.id : 1e9),
    rateLo: (a, b) => (a.rating || 99) - (b.rating || 99) || a.name.localeCompare(b.name),
  };
  ps.sort(cmp[srt] || cmp.count);
  const SORTS: [string, string][] = [['count', 'Most flown'], ['recent', 'Recent'], ['az', 'A to Z'], ['za', 'Z to A'], ['nat', 'Nationality'], ['staff', 'Staff no.'], ...(shown ? [['rateHi', 'Rating high to low'], ['rateLo', 'Rating low to high']] as [string, string][] : [])];
  const SHOWS: [string, string][] = [['CA', 'Captains'], ['FO', 'First officers'], ['all', 'All pilots'], ['trainers', 'Instructors'], ['notes', 'With notes'], ...(shown ? [['rated', 'Rated']] as [string, string][] : [])];
  const active = (srt !== 'count' ? 1 : 0) + (show !== 'CA' ? 1 : 0);

  const tick = (on: boolean) => (on ? <Check size={20} class="acc" /> : null);
  return (
    <Page title="Pilots" actions={<a class="tbtn bold" href="#/pilot-edit/new">Add</a>}>
      <div class="searchbar">
        <input type="search" placeholder="Search name, staff no." value={q} onInput={e => setQ((e.target as HTMLInputElement).value)} />
        <button class="fbtn" onClick={() => setOpen(!open)}><SlidersHorizontal size={18} />{active ? <span class="count">{active}</span> : null}</button>
      </div>
      {open ? <>
        <Sect title="Sort" />
        <Group>{SORTS.map(([k, l]) => <Row key={k} k={l} onClick={() => setSort(k)} right={tick(srt === k)} />)}</Group>
        <Group><label class="row"><span class="k">Ratings</span><input type="checkbox" class="switch" checked={shown} onChange={e => saveSettings({ showRatings: (e.target as HTMLInputElement).checked })} /></label></Group>
        <Sect title="Show" />
        <Group>{SHOWS.map(([k, l]) => <Row key={k} k={l} onClick={() => setShow(k)} right={tick(show === k)} />)}</Group>
        <div class="sect" style={{ justifyContent: 'center' }}><button onClick={() => { setSort('count'); setShow('CA'); setOpen(false); }}>{active ? 'Clear' : 'Done'}</button></div>
      </> : null}
      {!ps.length ? <Empty>No pilots</Empty> : <Group>{ps.slice(0, 400).map(p => (
        <Row key={p.id} href={'#/pilot/' + p.id}
          k={<>{p.nat ? flag(p.nat) + ' ' : ''}{p.name}{shown && p.rating ? <span class="rate"> {starText(p.rating)}</span> : null}</>}
          s={srt === 'nat' ? [countryName(p.nat) || 'No nationality', gradeLabel(p.grade) || p.rank].filter(Boolean).join(' · ') : srt === 'staff' ? [p.id.startsWith('x-') ? 'No staff no.' : p.id, gradeLabel(p.grade) || p.rank].join(' · ') : shown && p.note ? p.note.split('\n')[0] : [gradeLabel(p.grade) || p.rank, p.last ? day(p.last) : ''].filter(Boolean).join(' · ')}
          v={p.n || ''} />))}
      </Group>}
    </Page>
  );
}
