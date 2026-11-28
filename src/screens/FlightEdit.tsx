import { useState } from 'preact/hooks';
import { Plus } from 'lucide-preact';
import { useStore, patch, remove } from '../lib/store';
import { hm, toMin, today, MON } from '../lib/time';
import { myPos } from '../lib/trips';
import { sortFlights, isUlr } from '../lib/stats';
import { Page, Empty, go, toast } from '../components/ui';
import type { CrewMember, Flight } from '../lib/types';

type Pos = 'op' | 'aug';
type Row = { name: string; id: string; rank: string; pos: Pos };
const flip = (p: Pos): Pos => (p === 'op' ? 'aug' : 'op');
const pad = (flt: string) => (/^\d+$/.test(flt.trim()) ? flt.trim().padStart(4, '0') : flt.trim());
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const dayLabel = (iso: string) => iso ? `${DOW[new Date(iso + 'T00:00:00Z').getUTCDay()]} ${+iso.slice(8)} ${MON[+iso.slice(5, 7) - 1][0]}${MON[+iso.slice(5, 7) - 1].slice(1).toLowerCase()}` : '';

function Seat(p: { value: Pos; onChange: (v: Pos) => void }) {
  return <div class="seg">
    <button class={p.value === 'op' ? 'on' : ''} onClick={() => p.onChange('op')}>Op</button>
    <button class={p.value === 'aug' ? 'on' : ''} onClick={() => p.onChange('aug')}>Aug</button>
  </div>;
}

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
    if (!rows.length) rows.push({ name: '', id: '', rank: 'CA', pos: 'op' });
    return {
      date: f?.date || roster?.date || today(), flt: f?.flt ? String(+f.flt || f.flt) : roster ? String(+roster.flt) : '', type: f?.type || roster?.type || '388', reg: f?.reg || '',
      from: f?.from || roster?.from || 'DXB', to: f?.to || roster?.to || '', atd: f?.atd || roster?.std || '', ata: f?.ata || roster?.sta || '',
      block: hm(f?.block ?? roster?.block ?? 0), stick: hm(f?.stick ?? roster?.block ?? 0), stickTouched: !!f && f.stick !== f.block,
      tko: !!f?.tko, ldg: !!f?.ldg, ulr: f ? isUlr(f) : (roster?.block || 0) >= 16 * 60, role: f?.role || me?.rank || 'FO', seat, rows,
    };
  });
  if (!isNew && !existing) return <Page title="Flight" back="#/flights"><Empty>Not found</Empty></Page>;

  const set = (n: Partial<typeof v>) => {
    const x = { ...v, ...n };
    if (('atd' in n || 'ata' in n) && x.atd && x.ata) { let d = toMin(x.ata) - toMin(x.atd); if (d < 0) d += 1440; x.block = hm(d); }
    if (!x.stickTouched && ('atd' in n || 'ata' in n || 'block' in n || 'seat' in n || 'rows' in n)) {
      const b = toMin(x.block);
      x.stick = hm(x.seat === 'aug' && x.rows.filter(r => r.name).length >= 2 ? Math.round(b / 2) : b);
    }
    setV(x);
  };
  const val = (k: keyof typeof v) => (e: Event) => set({ [k]: (e.target as HTMLInputElement).value } as any);
  const setRow = (i: number, r: Partial<Row>) => set({ rows: v.rows.map((x, j) => (j === i ? { ...x, ...r } : x)) });
  // changing my seat moves the whole crew with me, so the pairs stay together
  const setSeat = (seat: Pos) => { if (seat !== v.seat) set({ seat, rows: v.rows.map(r => ({ ...r, pos: flip(r.pos) })) }); };
  const addRow = () => set({ rows: [...v.rows, { name: '', id: '', rank: v.rows.length === 1 ? 'CA' : 'FO', pos: flip(v.seat) }] });

  const pilotList = Object.values(s.pilots).sort((a, b) => a.name.localeCompare(b.name));
  const pickPilot = (i: number, text: string) => {
    const m = text.match(/·\s*(\d+)\s*$/);
    const pl = m ? s.pilots[m[1]] : pilotList.find(x => x.name.toLowerCase() === text.trim().toLowerCase());
    if (pl) setRow(i, { name: pl.name, id: pl.id, rank: pl.rank || v.rows[i].rank });
  };
  const lastCrew = () => {
    const prev = sortFlights(s.flights).find(f => f.date <= v.date && f.id !== p.id && (f.crew || []).length > 1);
    if (!prev) return toast('No earlier flight with crew');
    const prevSeat = myPos(prev, me?.id) || 'op';
    const rows: Row[] = (prev.crew || []).filter(c => c.id !== me?.id)
      .map(c => ({ name: c.name, id: c.id, rank: c.rank, pos: (c.pos as Pos) === prevSeat || !c.pos ? v.seat : flip(v.seat) }));
    set({ rows });
  };

  const save = () => {
    if (!v.date || !v.from || !v.to) return toast('Date, from and to needed');
    const crew: CrewMember[] = v.rows.filter(r => r.name.trim())
      .map(r => ({ name: r.name.trim(), id: r.id || 'x-' + r.name.trim().toLowerCase().replace(/\W+/g, '-'), rank: r.rank, pos: r.pos }));
    const many = crew.length >= 2;
    if (me) {
      const old = existing?.crew?.find(c => c.id === me.id);
      crew.push({ ...(old || { name: me.name, id: me.id }), rank: v.role || me.rank, pos: v.seat } as CrewMember);
    }
    if (!many) crew.forEach(c => delete c.pos);
    const flt = pad(v.flt), from = v.from.trim().toUpperCase(), to = v.to.trim().toUpperCase();
    let id = p.id;
    if (isNew) {
      id = flt ? `${v.date}_${flt}_${from}_${to}` : `m_${v.date}_${Date.now().toString(36)}`;
      if (s.flights[id]) return toast('Already logged');
    }
    patch('flights', id, {
      date: v.date, flt, type: v.type.trim(), reg: v.reg.trim().toUpperCase(), from, to, atd: v.atd, ata: v.ata,
      block: toMin(v.block), stick: toMin(v.stick), tko: v.tko, ldg: v.ldg, ulr: v.ulr, role: v.role.trim().toUpperCase(), crew,
      ...(isNew ? { src: 'manual', sdc: [] } : {}),
    });
    for (const c of crew) if (c.id !== me?.id && !s.pilots[c.id]) patch('pilots', c.id, { id: c.id, name: c.name, rank: c.rank });
    toast('Saved');
    go('#/flight/' + encodeURIComponent(id), true);
  };
  const del = () => { if (confirm('Delete this flight?')) { remove('flights', p.id); go('#/flights', true); } };

  const title = v.to ? `${v.from || '?'} → ${v.to}` : isNew ? 'Log flight' : 'Flight';
  return (
    <Page title={title} sub={`${v.flt ? 'EK' + v.flt + ' · ' : ''}${dayLabel(v.date)}`} back={isNew ? '#/flights' : '#/flight/' + encodeURIComponent(p.id)}
      actions={<button class="tbtn bold" onClick={save}>Save</button>}>
      <div class="group">
        <label class="row"><span class="k">Date</span><input class="v" type="date" value={v.date} onInput={val('date')} /></label>
        <label class="row"><span class="k">Flight</span><input class="v" value={v.flt} onInput={val('flt')} inputMode="numeric" placeholder="EK" /></label>
        <label class="row"><span class="k">From</span><input class="v caps" value={v.from} onInput={val('from')} maxLength={3} /></label>
        <label class="row"><span class="k">To</span><input class="v caps" value={v.to} onInput={val('to')} maxLength={3} /></label>
        <label class="row"><span class="k">Reg</span><input class="v caps" value={v.reg} onInput={val('reg')} placeholder="A6E" /></label>
      </div>

      <div class="sect"><span>Times UTC</span></div>
      <div class="group">
        <label class="row"><span class="k">Off blocks</span><input class="v" type="time" value={v.atd} onInput={val('atd')} /></label>
        <label class="row"><span class="k">On blocks</span><input class="v" type="time" value={v.ata} onInput={val('ata')} /></label>
        <label class="row"><span class="k">Block</span><input class="v" value={v.block} onInput={val('block')} inputMode="numeric" /></label>
        <label class="row"><span class="k">Stick</span><input class="v" value={v.stick} onInput={e => set({ stick: (e.target as HTMLInputElement).value, stickTouched: true })} inputMode="numeric" /></label>
      </div>

      <div class="sect"><span>Crew</span><button onClick={lastCrew}>Same as last</button></div>
      <datalist id="pilots">{pilotList.map(pl => <option key={pl.id} value={`${pl.name} · ${pl.id}`} />)}</datalist>
      <div class="group">
        <div class="row"><span class="k me">{me?.name || 'Me'}</span><span class="rank">{v.role}</span><Seat value={v.seat} onChange={setSeat} /></div>
        {v.rows.map((r, i) => (
          <div key={i} class="row crew2">
            <div class="top2">
              <input class="crewname" list="pilots" value={r.name} placeholder={i === 0 ? 'Captain' : 'Name'}
                onInput={e => { const name = (e.target as HTMLInputElement).value; const known = s.pilots[r.id]; setRow(i, { name, id: known && known.name !== name ? '' : r.id }); }} onChange={e => pickPilot(i, (e.target as HTMLInputElement).value)} />
              <Seat value={r.pos} onChange={pos => setRow(i, { pos })} />
            </div>
            <div class="bot2">
              <input class="bare" value={r.id.startsWith('x-') ? '' : r.id} placeholder="Staff no." inputMode="numeric"
                onInput={e => { const id = (e.target as HTMLInputElement).value.trim(); const pl = s.pilots[id]; setRow(i, pl ? { id, name: pl.name, rank: pl.rank || r.rank } : { id }); }} />
              <select class="rank" value={r.rank} onChange={e => setRow(i, { rank: (e.target as HTMLSelectElement).value })}>
                <option>CA</option><option>FO</option><option>SFO</option>
              </select>
            </div>
          </div>
        ))}
        {v.rows.length < 3 ? <button class="row" onClick={addRow}><Plus size={20} class="acc" /><span class="k acc">Add pilot</span></button> : null}
      </div>

      <div style={{ height: "24px" }} />
      <div class="group">
        <label class="row"><span class="k">ULR</span><input type="checkbox" class="switch" checked={v.ulr} onChange={e => set({ ulr: (e.target as HTMLInputElement).checked })} /></label>
        <label class="row"><span class="k">Take off</span><input type="checkbox" class="switch" checked={v.tko} onChange={e => set({ tko: (e.target as HTMLInputElement).checked })} /></label>
        <label class="row"><span class="k">Landing</span><input type="checkbox" class="switch" checked={v.ldg} onChange={e => set({ ldg: (e.target as HTMLInputElement).checked })} /></label>
      </div>

      {isNew ? null : <div class="group" style={{ marginTop: '32px' }}><button class="row" onClick={del}><span class="k" style={{ color: 'var(--bad)', textAlign: 'center' }}>Delete flight</span></button></div>}
    </Page>
  );
}
