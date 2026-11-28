import { useState } from 'preact/hooks';
import { useStore } from '../lib/store';
import { Page, Chips, Empty, Group, Row, day } from '../components/ui';
import { buildTrips, tripsWith } from '../lib/trips';
import { useRatingsShown, useLongPress, starText } from '../lib/privacy';

const mem = { q: '', sort: 'count' };

export function Pilots() {
  const s = useStore();
  const shown = useRatingsShown();
  const lp = useLongPress();
  const [q, setQ] = useState(mem.q);
  const [sort, setSort] = useState(mem.sort);
  Object.assign(mem, { q, sort });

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
  if (ql) ps = ps.filter(p => [p.name, p.id, p.note, p.grade, ...(p.tags || [])].join(' ').toLowerCase().includes(ql));
  if (sort === 'notes') ps = ps.filter(p => p.note);
  if (sort === 'trainers') ps = ps.filter(p => p.grade);
  if (sort === 'rated' && shown) ps = ps.filter(p => p.rating).sort((a, b) => (b.rating || 0) - (a.rating || 0) || b.n - a.n);
  else if (sort === 'name') ps.sort((a, b) => a.name.localeCompare(b.name));
  else if (sort === 'recent') ps.sort((a, b) => b.last.localeCompare(a.last));
  else ps.sort((a, b) => b.n - a.n || b.last.localeCompare(a.last));

  return (
    <Page title="Pilots" titleProps={lp}>
      <input type="search" class="search" placeholder="Search" value={q} onInput={e => setQ((e.target as HTMLInputElement).value)} />
      <Chips options={[['count', 'Most flown'], ['recent', 'Recent'], ['name', 'A to Z'], ['trainers', 'Instructors'], ['notes', 'Notes'], ...(shown ? [['rated', 'Rated'] as [string, string]] : [])]} value={sort} onChange={setSort} />
      {!ps.length ? <Empty>No pilots</Empty> : <Group>{ps.slice(0, 300).map(p => (
        <Row key={p.id} href={'#/pilot/' + p.id}
          k={<>{p.name}{shown && p.rating ? <span class="rate"> {starText(p.rating)}</span> : null}</>}
          s={shown && p.note ? p.note.split('\n')[0] : [p.grade || p.rank, p.last ? day(p.last) : ''].filter(Boolean).join(' · ')}
          v={p.n || ''} />))}
      </Group>}
    </Page>
  );
}
