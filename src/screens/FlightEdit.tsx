import { useState } from 'preact/hooks';
import { useStore, patch, remove } from '../lib/store';
import { hm, toMin, today } from '../lib/time';
import { others } from '../lib/stats';
import { Page, Card, Field, Empty, go, toast } from '../components/ui';
import type { Flight } from '../lib/types';

export function FlightEdit(p: { id: string }) {
  const s = useStore();
  const isNew = p.id === 'new';
  const me = s.settings.me;
  const f: Partial<Flight> | undefined = isNew
    ? { date: today(), type: '388', flt: '', reg: 'A6E', from: 'DXB', to: '', atd: '', ata: '', block: 0, stick: 0, tko: false, ldg: false, sdc: [], crew: [], role: me?.rank || 'FO' }
    : s.flights[p.id];
  const [v, setV] = useState(() => f ? {
    date: f.date!, flt: f.flt!, type: f.type!, reg: f.reg!, from: f.from!, to: f.to!, atd: f.atd!, ata: f.ata!,
    block: hm(f.block), stick: hm(f.stick), tko: !!f.tko, ldg: !!f.ldg, sdc: (f.sdc || []).join(', '), role: f.role || '',
    crew: others(f as Flight, me?.id).map(c => `${c.name}, ${c.id}, ${c.rank}`).join('\n'),
  } : null);
  if (!f || !v) return <Page title="Edit flight" back="#/flights"><Empty>Not found</Empty></Page>;

  const up = (k: string) => (e: Event) => {
    const t = e.target as HTMLInputElement;
    const val = t.type === 'checkbox' ? t.checked : t.value;
    const n = { ...v, [k]: val } as typeof v;
    if ((k === 'atd' || k === 'ata') && n.atd && n.ata) {
      let d = toMin(n.ata) - toMin(n.atd); if (d < 0) d += 1440;
      n.block = hm(d); n.stick = hm(d);
    }
    setV(n);
  };
  const save = () => {
    if (!v.date || !v.from || !v.to) return toast('Date, from and to are required');
    const crew = v.crew.split('\n').map(l => l.split(',').map(x => x.trim())).filter(x => x[0])
      .map(([name, id, rank]) => ({ name, id: id || 'x-' + name.toLowerCase().replace(/\W+/g, '-'), rank: (rank || 'CA').toUpperCase() }));
    if (me) crew.push((f.crew || []).find(c => c.id === me.id) || { name: me.name, id: me.id, rank: v.role || me.rank });
    const id = isNew ? `m_${v.date}_${Date.now().toString(36)}` : p.id;
    patch('flights', id, {
      date: v.date, flt: v.flt.trim(), type: v.type.trim(), reg: v.reg.trim().toUpperCase(), from: v.from.trim().toUpperCase(), to: v.to.trim().toUpperCase(),
      atd: v.atd, ata: v.ata, block: toMin(v.block), stick: toMin(v.stick), tko: v.tko, ldg: v.ldg, role: v.role.trim().toUpperCase(),
      sdc: v.sdc.split(',').map(x => x.trim().toUpperCase()).filter(Boolean), crew, ...(isNew ? { src: 'manual' } : {}),
    });
    for (const c of crew) if (c.id !== me?.id && !s.pilots[c.id]) patch('pilots', c.id, { id: c.id, name: c.name, rank: c.rank });
    toast('Saved');
    go('#/flight/' + encodeURIComponent(id), true);
  };
  const del = () => { if (confirm('Delete this flight and its notes?')) { remove('flights', p.id); go('#/flights', true); } };

  return (
    <Page title={isNew ? 'Add flight' : 'Edit flight'} back={isNew ? '#/flights' : '#/flight/' + encodeURIComponent(p.id)}>
      <Card>
        {f.src === 'ek' ? <p class="muted">Imported from EK. If a later EK report has different values for this flight, the import updates them. Notes, tags and stars are never touched.</p> : null}
        <div class="frow">
          <Field label="Date"><input type="date" value={v.date} onInput={up('date')} /></Field>
          <Field label="Flight no."><input value={v.flt} onInput={up('flt')} inputMode="numeric" /></Field>
        </div>
        <div class="frow">
          <Field label="From"><input class="caps" value={v.from} onInput={up('from')} /></Field>
          <Field label="To"><input class="caps" value={v.to} onInput={up('to')} /></Field>
        </div>
        <div class="frow">
          <Field label="Type code"><input value={v.type} onInput={up('type')} /></Field>
          <Field label="Reg"><input class="caps" value={v.reg} onInput={up('reg')} /></Field>
        </div>
        <div class="frow">
          <Field label="ATD (UTC)"><input type="time" value={v.atd} onInput={up('atd')} /></Field>
          <Field label="ATA (UTC)"><input type="time" value={v.ata} onInput={up('ata')} /></Field>
        </div>
        <div class="frow">
          <Field label="Block (h:mm)"><input value={v.block} onInput={up('block')} /></Field>
          <Field label="Stick (h:mm)"><input value={v.stick} onInput={up('stick')} /></Field>
        </div>
        <div class="frow">
          <label class="check-l"><input type="checkbox" checked={v.tko} onChange={up('tko')} /> Take off</label>
          <label class="check-l"><input type="checkbox" checked={v.ldg} onChange={up('ldg')} /> Landing</label>
        </div>
        <div class="frow">
          <Field label="My role"><input class="caps" value={v.role} onInput={up('role')} placeholder="FO" /></Field>
          <Field label="Special duty codes"><input class="caps" value={v.sdc} onInput={up('sdc')} placeholder="R, RNCY" /></Field>
        </div>
        <Field label="Crew, one per line: Name, staff no, rank"><textarea rows={3} value={v.crew} onInput={up('crew')} /></Field>
        <div class="btns"><button class="btn pri" onClick={save}>Save</button>{isNew ? null : <button class="btn danger" onClick={del}>Delete</button>}</div>
      </Card>
    </Page>
  );
}
