import { useState } from 'preact/hooks';
import { useStore, patch, remove } from '../lib/store';
import { hm, toMin, today } from '../lib/time';
import { myPos } from '../lib/trips';
import { sortFlights } from '../lib/stats';
import { Page, Card, Field, Empty, go, toast } from '../components/ui';
import type { CrewMember, Flight } from '../lib/types';

type Pos = 'op' | 'aug';
type Row = { name: string; id: string; rank: string; pos: Pos };
const flip = (p: Pos): Pos => (p === 'op' ? 'aug' : 'op');
const blankRow = (pos: Pos = 'op', rank = 'CA'): Row => ({ name: '', id: '', rank, pos });
const pad = (flt: string) => (/^\d+$/.test(flt.trim()) ? flt.trim().padStart(4, '0') : flt.trim());

/**
 * Log or edit a flight. Route arg: 'new', 'r:<rosterId>' (prefilled from the roster), or a flight id.
 * New flights get the same id format as the EK import, so a later EK import merges instead of duplicating.
 */
export function FlightEdit(p: { id: string }) {
  const s = useStore();
  const me = s.settings.me;
  const roster = p.id.startsWith('r:') ? s.roster[p.id.slice(2)] : undefined;
  const isNew = p.id === 'new' || !!roster;
  const existing: Flight | undefined = isNew ? undefined : s.flights[p.id];

  const [v, setV] = useState(() => {
    const f = existing;
    const seat: Pos = (f && myPos(f, me?.id)) || 'op';
    const rows: Row[] = f ? (f.crew || []).filter(c => c.id !== me?.id).map(c => ({ name: c.name, id: c.id, rank: c.rank, pos: (c.pos as Pos) || seat })) : [];
    while (rows.length < 3) rows.push(blankRow(rows.length === 0 ? 'op' : 'aug', rows.length === 2 ? 'FO' : 'CA'));
    return {
      date: f?.date || roster?.date || today(), flt: f?.flt || roster?.flt || '', type: f?.type || roster?.type || '388', reg: f?.reg || 'A6E',
      from: f?.from || roster?.from || 'DXB', to: f?.to || roster?.to || '', atd: f?.atd || roster?.std || '', ata: f?.ata || roster?.sta || '',
      block: hm(f?.block ?? roster?.block ?? 0), stick: hm(f?.stick ?? roster?.block ?? 0), stickTouched: !!f && f.stick !== f.block,
      tko: !!f?.tko, ldg: !!f?.ldg, role: f?.role || me?.rank || 'FO', seat, rows,
    };
  });
  if (!isNew && !existing) return <Page title="Edit flight" back="#/flights"><Empty>Not found</Empty></Page>;

  const set = (n: Partial<typeof v>) => {
    const x = { ...v, ...n };
    if (('atd' in n || 'ata' in n) && x.atd && x.ata) {
      let d = toMin(x.ata) - toMin(x.atd); if (d < 0) d += 1440;
      x.block = hm(d);
    }
    if (!x.stickTouched && ('atd' in n || 'ata' in n || 'block' in n || 'seat' in n)) {
      const b = toMin(x.block);
      x.stick = hm(x.seat === 'aug' ? Math.round(b / 2) : b);
    }
    setV(x);
  };
  const inp = (k: keyof typeof v) => (e: Event) => set({ [k]: (e.target as HTMLInputElement).value } as any);
  const setRow = (i: number, r: Partial<Row>) => set({ rows: v.rows.map((x, j) => (j === i ? { ...x, ...r } : x)) });
  // switching my seat moves the whole crew with me, so the pairs stay together
  const setSeat = (seat: Pos) => { if (seat !== v.seat) set({ seat, rows: v.rows.map(r => ({ ...r, pos: flip(r.pos) })) }); };

  const pilotList = Object.values(s.pilots).sort((a, b) => a.name.localeCompare(b.name));
  const pickPilot = (i: number, text: string) => {
    const m = text.match(/·\s*(\d+)\s*$/);
    const pl = m ? s.pilots[m[1]] : pilotList.find(x => x.name.toLowerCase() === text.trim().toLowerCase());
    if (pl) setRow(i, { name: pl.name, id: pl.id, rank: pl.rank || v.rows[i].rank });
    else setRow(i, { name: text, id: '' });
  };
  const lastCrew = () => {
    const prev = sortFlights(s.flights).find(f => f.date <= v.date && f.id !== p.id && (f.crew || []).length > 1);
    if (!prev) return toast('No earlier flight with crew');
    const prevSeat = myPos(prev, me?.id) || 'op';
    const rows: Row[] = (prev.crew || []).filter(c => c.id !== me?.id)
      .map(c => ({ name: c.name, id: c.id, rank: c.rank, pos: (c.pos as Pos) === prevSeat || !c.pos ? v.seat : flip(v.seat) }));
    while (rows.length < 3) rows.push(blankRow('aug', 'FO'));
    set({ rows });
    toast(`Crew copied from ${prev.from}-${prev.to}`);
  };

  const save = () => {
    if (!v.date || !v.from || !v.to) return toast('Date, from and to are required');
    const crew: CrewMember[] = v.rows.filter(r => r.name.trim())
      .map(r => ({ name: r.name.trim(), id: r.id || 'x-' + r.name.trim().toLowerCase().replace(/\W+/g, '-'), rank: r.rank, pos: r.pos }));
    const many = crew.length >= 2;
    if (me) {
      const old = existing?.crew?.find(c => c.id === me.id);
      crew.push({ ...(old || { name: me.name, id: me.id }), rank: v.role || me.rank, ...(many ? { pos: v.seat } : {}) } as CrewMember);
    }
    if (!many) crew.forEach(c => delete c.pos);
    const flt = pad(v.flt), from = v.from.trim().toUpperCase(), to = v.to.trim().toUpperCase();
    let id = p.id;
    if (isNew) {
      id = flt ? `${v.date}_${flt}_${from}_${to}` : `m_${v.date}_${Date.now().toString(36)}`;
      if (s.flights[id]) return toast('This flight is already logged. Open it from the list to edit.');
    }
    patch('flights', id, {
      date: v.date, flt, type: v.type.trim(), reg: v.reg.trim().toUpperCase(), from, to, atd: v.atd, ata: v.ata,
      block: toMin(v.block), stick: toMin(v.stick), tko: v.tko, ldg: v.ldg, role: v.role.trim().toUpperCase(), crew,
      ...(isNew ? { src: 'manual', sdc: [] } : {}),
    });
    for (const c of crew) if (c.id !== me?.id && !s.pilots[c.id]) patch('pilots', c.id, { id: c.id, name: c.name, rank: c.rank });
    toast('Saved');
    go('#/flight/' + encodeURIComponent(id), true);
  };
  const del = () => { if (confirm('Delete this flight and its notes?')) { remove('flights', p.id); go('#/flights', true); } };

  return (
    <Page title={isNew ? 'Log flight' : 'Edit flight'} back={isNew ? '#/flights' : '#/flight/' + encodeURIComponent(p.id)}>
      <div class="cols">
        <div>
          <Card>
            {existing?.src === 'ek' ? <p class="muted">Imported from EK. A later EK import updates times and crew names, but keeps your notes and seat positions.</p> : null}
            <div class="frow">
              <Field label="Date"><input type="date" value={v.date} onInput={inp('date')} /></Field>
              <Field label="Flight no."><input value={v.flt} onInput={inp('flt')} inputMode="numeric" placeholder="412" /></Field>
            </div>
            <div class="frow">
              <Field label="From"><input class="caps" value={v.from} onInput={inp('from')} /></Field>
              <Field label="To"><input class="caps" value={v.to} onInput={inp('to')} /></Field>
            </div>
            <div class="frow">
              <Field label="ATD (UTC)"><input type="time" value={v.atd} onInput={inp('atd')} /></Field>
              <Field label="ATA (UTC)"><input type="time" value={v.ata} onInput={inp('ata')} /></Field>
            </div>
            <Field label="My seat">
              <div class="seg">
                <button class={v.seat === 'op' ? 'on' : ''} onClick={() => setSeat('op')}>Operating</button>
                <button class={v.seat === 'aug' ? 'on' : ''} onClick={() => setSeat('aug')}>Augmenting</button>
              </div>
            </Field>
            <div class="frow">
              <Field label="Block (h:mm)"><input value={v.block} onInput={inp('block')} /></Field>
              <Field label="Stick / in-seat (h:mm)"><input value={v.stick} onInput={e => set({ stick: (e.target as HTMLInputElement).value, stickTouched: true })} /></Field>
            </div>
            <div class="frow">
              <label class="check-l"><input type="checkbox" checked={v.tko} onChange={e => set({ tko: (e.target as HTMLInputElement).checked })} /> Take off</label>
              <label class="check-l"><input type="checkbox" checked={v.ldg} onChange={e => set({ ldg: (e.target as HTMLInputElement).checked })} /> Landing</label>
            </div>
            <div class="frow">
              <Field label="Reg"><input class="caps" value={v.reg} onInput={inp('reg')} /></Field>
              <Field label="Type code"><input value={v.type} onInput={inp('type')} /></Field>
            </div>
          </Card>
        </div>
        <div>
          <Card title="Crew" right={<button class="link" onClick={lastCrew}>Same crew as last flight</button>}>
            <p class="muted">Operating = in the seats with you when you operate. On 2 pilot flights fill in just the captain.</p>
            <datalist id="pilots">{pilotList.map(pl => <option key={pl.id} value={`${pl.name} · ${pl.id}`} />)}</datalist>
            {v.rows.map((r, i) => (
              <div key={i} class="crewrow">
                <input list="pilots" value={r.name} placeholder={i === 0 ? 'Captain name' : 'Name (optional)'} onChange={e => pickPilot(i, (e.target as HTMLInputElement).value)} onInput={e => setRow(i, { name: (e.target as HTMLInputElement).value, id: '' })} />
                <select value={r.rank} onChange={e => setRow(i, { rank: (e.target as HTMLSelectElement).value })}>
                  <option>CA</option><option>FO</option><option>SFO</option>
                </select>
                <select value={r.pos} onChange={e => setRow(i, { pos: (e.target as HTMLSelectElement).value as Pos })}>
                  <option value="op">Op</option><option value="aug">Aug</option>
                </select>
              </div>
            ))}
          </Card>
          <div class="btns"><button class="btn pri" onClick={save}>Save</button>{isNew ? null : <button class="btn danger" onClick={del}>Delete</button>}</div>
        </div>
      </div>
    </Page>
  );
}
