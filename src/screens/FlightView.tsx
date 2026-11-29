import { useStore, patch } from '../lib/store';
import { hm } from '../lib/time';
import { others, typeName } from '../lib/stats';
import { myPos } from '../lib/trips';
import type { CrewMember } from '../lib/types';
import { Page, AutoText, TagInput, Empty, Sect, Group, Row, day } from '../components/ui';
import SDC from '../data/sdc.json';
import { cityOf } from './Places';
import { lightMap, fltKey } from '../lib/fltRating';
import { FltNo, Lights } from '../components/ui';

const sdc = SDC as Record<string, string>;

export function FlightView(p: { id: string }) {
  const s = useStore();
  const f = s.flights[p.id];
  if (!f) return <Page title="Flight" back="#/flights"><Empty>Flight not found</Empty></Page>;
  const meId = s.settings.me?.id;
  const crew = others(f, meId);
  const checks = Object.values(s.events).filter(e => e.date === f.date);
  const seat = myPos(f, meId);
  const augmented = (f.crew || []).length >= 3;
  const lights = lightMap(s.places);
  // the flight number rating is stored on the outstation
  const base = s.settings.base || 'DXB';
  // only outbound sectors from base are rated
  const rated = f.from === base && f.to !== base ? f.to : '';
  const setPos = (id: string, pos: 'op' | 'aug') => {
    const c2: CrewMember[] = (f.crew || []).map(c => (c.id === id ? { ...c, pos } : c.id === meId && !c.pos && seat ? { ...c, pos: seat } : c));
    patch('flights', f.id, { crew: c2 });
  };
  return (
    <Page title={`${f.from} → ${f.to}`} sub={`${f.flt ? 'EK' + +f.flt + ' · ' : ''}${day(f.date)}`} back="#/flights"
      actions={<>
        <button class="tbtn" aria-label="Star" style={{ fontSize: '22px' }} onClick={() => patch('flights', f.id, { star: !f.star })}>{f.star ? '★' : '☆'}</button>
        <a class="tbtn" href={'#/edit-flight/' + encodeURIComponent(f.id)}>Edit</a>
      </>}>
      <div class="cols">
        <div>
          <Sect title="Flight" />
          <Group class="stat2">
            <div><div class="lbl">Block</div><div class="n">{hm(f.block)}</div></div>
            <div><div class="lbl">Stick</div><div class="n">{hm(f.stick)}</div></div>
          </Group>
          <Group>
            {f.atd ? <Row k="Off / on blocks" v={`${f.atd} → ${f.ata}z`} /> : null}
            <Row k="Aircraft" v={`${typeName(f.type, s.settings)}${f.reg ? ' · ' + f.reg : ''}`} />
            <Row k="Role" v={`${f.role}${augmented && seat ? (seat === 'op' ? ' · Operating' : ' · Augmenting') : ''}`} />
            <Row k="Take off" v={f.tko ? 'Yes' : 'No'} />
            <Row k="Landing" v={f.ldg ? 'Yes' : 'No'} />
            {f.sdc?.length ? <Row k="Duty" v={f.sdc.map(c => sdc[c] || c).join(', ')} /> : null}
          </Group>
          {crew.length ? <>
            <Sect title="Crew" />
            <Group>{crew.map(c => (
              <Row key={c.id} href={augmented ? undefined : '#/pilot/' + c.id}
                k={augmented ? <a href={'#/pilot/' + c.id} style={{ color: 'var(--text)' }}>{c.name}</a> : c.name}
                s={c.rank} right={augmented ? <div class="seg">
                  <button class={c.pos === 'op' ? 'on' : ''} onClick={() => setPos(c.id, 'op')}>Op</button>
                  <button class={c.pos === 'aug' ? 'on' : ''} onClick={() => setPos(c.id, 'aug')}>Aug</button>
                </div> : undefined} />))}
            </Group>
          </> : null}
          {f.flt && rated ? <Group><Row k={<FltNo flt={f.flt} light={lights[fltKey(f.flt)]} />} right={<Lights value={lights[fltKey(f.flt)]} onChange={v => patch('places', rated, { id: rated, flights: { [fltKey(f.flt)]: v } })} />} /></Group> : null}
          <Sect title="Places" />
          <Group>{[f.from, f.to].filter((a, i, arr) => a !== (s.settings.base || 'DXB') && arr.indexOf(a) === i).map(a => <Row key={a} href={'#/place/' + a} left={<span class="code">{a}</span>} k={cityOf(a) || a} />)}</Group>
          {checks.length ? <>
            <Sect title="Checks" />
            <Group>{checks.map(e => <Row key={e.id} k={e.event} s={e.trainer?.name} v={e.status} href={e.trainer ? '#/pilot/' + e.trainer.id : undefined} />)}</Group>
          </> : null}
        </div>
        <div>
          <Sect title="Notes" />
          <AutoText key={f.id} value={f.note} onSave={v => patch('flights', f.id, { note: v })} rows={8} placeholder="Notes" />
          <Sect title="Tags" />
          <TagInput key={f.id} value={f.tags} onSave={v => patch('flights', f.id, { tags: v })} placeholder="go-around, CAT3" />
        </div>
      </div>
    </Page>
  );
}
