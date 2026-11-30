import { useState } from 'preact/hooks';
import { useStore } from '../lib/store';
import { buildTrips } from '../lib/trips';
import { daysAgo } from '../lib/time';
import { Page, Empty, Group, Row, Sect, day } from '../components/ui';
import { briefTemplate, PLACE_FIELDS } from '../lib/config';

function labelsFor(st: Parameters<typeof briefTemplate>[0]): Record<string, string> {
  const t = briefTemplate(st);
  return Object.fromEntries([
    ...t.facts.map(([k, l]) => [k, l]),
    ...t.sections.flatMap(sec => sec.subs.map(([k, l]) => [k, l === 'Notes' || l === 'Procedure' ? sec.label : `${sec.label}: ${l}`])),
    ...PLACE_FIELDS.layover.map(([k, l]) => [k, l]),
  ]);
}
import NAMES from '../data/airportNames.json';
import { starText } from '../lib/privacy';

export const cityOf = (code: string) => (NAMES as Record<string, string>)[code] || '';
const mem = { q: '' };

/** Every airport you've been to, have planned, or have notes on. Visits = trips (see lib/trips.ts). */
export function placeIndex(s: ReturnType<typeof useStore>) {
  const base = s.settings.base || 'DXB';
  const idx: Record<string, { code: string; visits: number; last: string; next: string; notes: boolean }> = {};
  const get = (c: string) => idx[c] || (idx[c] = { code: c, visits: 0, last: '', next: '', notes: false });
  for (const t of buildTrips(Object.values(s.flights), base)) for (const a of t.dests) { const p = get(a); p.visits++; if (t.end > p.last) p.last = t.end; }
  for (const r of Object.values(s.roster)) if (r.date >= daysAgo(1)) for (const a of [r.from, r.to]) if (a !== base) { const p = get(a); if (!p.next || r.date < p.next) p.next = r.date; }
  for (const pl of Object.values(s.places)) {
    const has = [pl.layover, pl.briefing].some(g => g && Object.values(g).some(v => v && v.trim()));
    if (has) get(pl.id).notes = true;
    else if (pl.rating || Object.values(pl.flights || {}).some(Boolean)) get(pl.id);
  }
  return idx;
}

export function Places() {
  const s = useStore();
  const [q, setQ] = useState(mem.q);
  mem.q = q;
  const idx = placeIndex(s);
  const ql = q.trim().toLowerCase();
  let list = Object.values(idx);
  if (ql) list = list.filter(p => p.code.toLowerCase().includes(ql) || cityOf(p.code).toLowerCase().includes(ql));
  list.sort((a, b) => (b.next ? 1 : 0) - (a.next ? 1 : 0) || (a.next && b.next ? a.next.localeCompare(b.next) : 0) || b.visits - a.visits || a.code.localeCompare(b.code));
  const addable = /^[a-z]{3}$/.test(ql) && !idx[ql.toUpperCase()];
  const LABELS = labelsFor(s.settings);
  // search inside every note: the matching line, with where it came from
  const hits: { code: string; label: string; line: string; brief: boolean }[] = [];
  if (ql.length >= 3) for (const pl of Object.values(s.places)) for (const [g, fields] of [['briefing', pl.briefing], ['layover', pl.layover]] as const) for (const [k, v] of Object.entries(fields || {})) {
    if (!v || !(v.toLowerCase().includes(ql) || (LABELS[k] || '').toLowerCase().includes(ql))) continue;
    const line = v.split('\n').find(l => l.toLowerCase().includes(ql)) || v.split('\n')[0];
    hits.push({ code: pl.id, label: LABELS[k] || k, line: line.trim(), brief: g === 'briefing' });
  }
  return (
    <Page title="Places" actions={<a class="tbtn bold" href="#/map">Map</a>}>
      <input type="search" class="search" placeholder="Search airports and notes" value={q} onInput={e => setQ((e.target as HTMLInputElement).value)} />
      {addable ? <Group><Row k={`Add ${ql.toUpperCase()}`} s={cityOf(ql.toUpperCase())} href={'#/place/' + ql.toUpperCase()} /></Group> : null}
      {hits.length ? <>
        <Sect title="In notes" />
        <Group>{hits.slice(0, 50).map((h, i) => <Row key={i} href={(h.brief ? '#/brief/' : '#/place/') + h.code} left={<span class="code">{h.code}</span>} k={h.line} s={h.label} />)}</Group>
        {list.length ? <Sect title="Airports" /> : null}
      </> : null}
      {!list.length && !addable && !hits.length ? <Empty>No places</Empty> : <Group>{list.map(p => (
        <Row key={p.code} href={'#/place/' + p.code}
          left={<span class="code">{p.code}</span>}
          k={<>{cityOf(p.code) || p.code}{s.places[p.code]?.rating ? <span class="rate"> {starText(s.places[p.code].rating)}</span> : null}{p.notes ? <span class="dot acc" style={{ marginLeft: '8px', verticalAlign: 'middle' }} /> : null}</>}
          s={p.next ? `Next ${day(p.next)}` : p.last ? `Last ${day(p.last)}` : ''}
          v={p.visits || ''} />))}
      </Group>}
    </Page>
  );
}
