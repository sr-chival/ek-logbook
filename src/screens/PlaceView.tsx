import { useStore, patch } from '../lib/store';
import { buildTrips } from '../lib/trips';
import { useEffect, useState } from 'preact/hooks';
import { loadFacts, briefDefaults } from '../lib/airports';
import { ChevronDown, ChevronUp } from 'lucide-preact';
import { PLACE_FIELDS, briefTemplate, type BriefField } from '../lib/config';
import { addBriefField } from '../lib/briefTemplate';
import { Page, AutoText, Sect, Group, Row, day, Stars, Lights, FltNo, EditSheet } from '../components/ui';
import { Plus } from 'lucide-preact';
import { fltKey } from '../lib/fltRating';
import { cityOf, placeIndex } from './Places';
import TZ from '../data/airportTz.json';

function localNow(code: string) {
  const tz = (TZ as Record<string, string>)[code];
  if (!tz) return '';
  const now = new Date();
  const t = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(now);
  const off = new Intl.DateTimeFormat('en-GB', { timeZone: tz, timeZoneName: 'shortOffset' }).formatToParts(now).find(p => p.type === 'timeZoneName')?.value.replace('GMT', 'UTC') || '';
  return `${t} local · ${off === 'UTC' ? 'UTC' : off}`;
}

export function PlaceView(p: { code: string }) {
  const s = useStore();
  const code = p.code.toUpperCase();
  const pl = s.places[code];
  const info = placeIndex(s)[code];
  const trips = buildTrips(Object.values(s.flights), s.settings.base || 'DXB').filter(t => t.dests.includes(code)).reverse();
  const next = Object.values(s.roster).filter(r => (r.to === code || r.from === code) && r.date >= new Date().toISOString().slice(0, 10)).sort((a, b) => a.date.localeCompare(b.date))[0];
  // flight numbers to and from here (flown and rostered), most flown first
  const fc: Record<string, number> = {};
  // outbound only (from base): return sectors aren't rated
  const base = s.settings.base || 'DXB';
  for (const f of Object.values(s.flights)) if (f.to === code && f.from === base && f.flt) fc[fltKey(f.flt)] = (fc[fltKey(f.flt)] || 0) + 1;
  for (const r of Object.values(s.roster)) if (r.to === code && r.from === base) fc[fltKey(r.flt)] = fc[fltKey(r.flt)] || 0;
  const fltNos = Object.entries(fc).sort((a, b) => b[1] - a[1] || +a[0] - +b[0]);
  const [open, setOpen] = useState<Set<string>>(new Set());
  const save = (group: 'layover' | 'briefing', key: string, v: string) => patch('places', code, { id: code, [group]: { [key]: v } });
  const field = (group: 'layover' | 'briefing', key: string, label: string, hint?: string) => (
    <div key={key} class="row note-row">
      <div class="lab">{label}</div>
      <AutoText grow rows={1} key={code + key} value={pl?.[group]?.[key]} placeholder={hint || 'Add'} onSave={v => save(group, key, v)} />
    </div>
  );
  const b = pl?.briefing || {};
  const { facts: BRIEF_FACTS, sections: BRIEFING } = briefTemplate(s.settings);
  const [adding, setAdding] = useState<string | null>(null);
  const [def, setDef] = useState<Record<string, string>>({});
  useEffect(() => { loadFacts().then(() => setDef(briefDefaults(code))); }, [code]);
  const addRow = (sec: string) => <Row key="add" left={<Plus size={20} class="acc" />} k={<span class="acc">Add field</span>} onClick={() => setAdding(sec)} />;
  // facts: short one-line values, Yes/No and Cat A/B/C as segmented controls
  const fact = ([k, l, t]: BriefField) => {
    if (t === 'yn' || t === 'abc') {
      const opts = t === 'yn' ? ['Yes', 'No'] : ['A', 'B', 'C'];
      return <div key={k} class="row"><span class="k">{l}</span><div class="seg">{opts.map(o =>
        <button key={o} class={b[k] === o ? 'on' : ''} onClick={() => save('briefing', k, b[k] === o ? '' : o)}>{o}</button>)}</div></div>;
    }
    // generic facts (ICAO, region, elevation, runways) fill in wherever I haven't written my own
    const shown = b[k] || def[k] || '';
    if (t === 'table') return <div key={k + shown.length} class={'row note-row' + (b[k] ? '' : ' generic')}><div class="lab">{l}</div>
      <AutoText grow rows={1} value={shown} placeholder="Add" onSave={v => { if (v !== shown) save('briefing', k, v); }} /></div>;
    return <label key={k} class="row"><span class="k">{l}</span>
      <input class={'v' + (b[k] ? '' : ' generic')} style={{ width: '55%' }} key={code + k + shown} defaultValue={shown} placeholder="Add"
        onBlur={e => { const v = (e.target as HTMLInputElement).value.trim(); if (v !== shown) save('briefing', k, v); }} /></label>;
  };
  const toggle = (k: string) => { const n = new Set(open); n.has(k) ? n.delete(k) : n.add(k); setOpen(n); };
  return (
    <Page title={code} sub={[cityOf(code), localNow(code)].filter(Boolean).join(' · ')} back="#/places" actions={<a class="tbtn bold" href={'#/brief/' + code}>Brief</a>}>
      <div class="cols">
        <div>
          <Sect title="Summary" />
          <Group class="stat2">
            <div><div class="lbl">Visits</div><div class="n">{info?.visits || 0}</div></div>
            <div><div class="lbl">{next ? 'Next' : 'Last'}</div><div class="n" style={{ fontSize: '20px', paddingTop: '4px' }}>{next ? day(next.date) : info?.last ? day(info.last) : 'None'}</div></div>
          </Group>
          <Stars value={pl?.rating} onChange={r => patch('places', code, { id: code, rating: r })} />
          {fltNos.length ? <>
            <Sect title="Flights" />
            <Group>{fltNos.map(([k, n]) => (
              <Row key={k} k={<FltNo flt={k} light={pl?.flights?.[k]} />} s={`${n} sector${n === 1 ? '' : 's'}`}
                right={<Lights value={pl?.flights?.[k]} onChange={v => patch('places', code, { id: code, flights: { [k]: v } })} />} />))}
            </Group>
          </> : null}
          <Sect title="Layover" />
          <Group>{PLACE_FIELDS.layover.map(([k, l]) => field('layover', k, l))}</Group>
        </div>
        <div>
          <Sect title="Briefing" />
          <Group>
            <Row k="Facts" onClick={() => toggle('facts')} v={(() => { const n = BRIEF_FACTS.filter(([k]) => b[k]?.trim()).length; return n ? `${n} / ${BRIEF_FACTS.length}` : ''; })()}
              right={open.has('facts') ? <ChevronUp size={18} class="chev" /> : <ChevronDown size={18} class="chev" />} />
            {open.has('facts') ? <>{BRIEF_FACTS.map(fact)}{addRow('facts')}</> : null}
          </Group>
          {BRIEFING.filter(sec => sec.key !== 'overview' || b.overview?.trim()).map(sec => {
            const filled = sec.subs.filter(([k]) => pl?.briefing?.[k]?.trim()).length;
            const isOpen = open.has(sec.key);
            return <Group key={sec.key}>
              <Row k={sec.label} onClick={() => { const n = new Set(open); isOpen ? n.delete(sec.key) : n.add(sec.key); setOpen(n); }}
                v={filled ? `${filled} / ${sec.subs.length}` : ''} right={isOpen ? <ChevronUp size={18} class="chev" /> : <ChevronDown size={18} class="chev" />} />
              {isOpen ? <>{sec.subs.map(([k, l, , hint]) => field('briefing', k, l, hint))}{addRow(sec.key)}</> : null}
            </Group>;
          })}
          {trips.length ? <>
            <Sect title="Trips" />
            <Group>{trips.slice(0, 30).map(t => {
              const f = t.flights.find(x => x.to === code) || t.flights[0];
              return <Row key={t.id} href={'#/flight/' + encodeURIComponent(f.id)} k={t.flights.filter(x => x.from !== x.to && x.to !== (s.settings.base || 'DXB')).map(x => x.to).join(' · ') || code}
                s={`${day(t.start)}${t.end !== t.start ? ' to ' + day(t.end) : ''}`} v={f.flt ? 'EK' + +f.flt : ''} />;
            })}</Group>
          </> : null}
        </div>
      </div>
      {adding ? <EditSheet title="New field" value="" onSave={v => addBriefField(adding, v)} onClose={() => setAdding(null)} /> : null}
    </Page>
  );
}
