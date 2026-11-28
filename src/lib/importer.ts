// Turns parsed EK reports into Firestore writes. Only "imported" fields are written, so notes, tags,
// stars, ratings and sim lengths the user set are never overwritten. Unchanged records are skipped.
import { state, bulk, saveSettings, type Coll } from './store';
import { parseFlightReport, parseTrainingReport, detectReport } from './importEk';

const FLIGHT_FIELDS = ['date', 'type', 'flt', 'reg', 'from', 'to', 'atd', 'ata', 'block', 'stick', 'tko', 'ldg', 'sdc', 'crew', 'role', 'src'] as const;
const SIM_FIELDS = ['date', 'event', 'fleet', 'rank', 'category', 'footprint', 'device', 'result', 'status', 'trainer', 'src'] as const;
const EVENT_FIELDS = ['date', 'event', 'fleet', 'category', 'result', 'status', 'trainer'] as const;

const pick = (o: any, keys: readonly string[]) => { const r: any = {}; for (const k of keys) if (o[k] !== undefined) r[k] = o[k]; return r; };
const same = (a: any, b: any) => JSON.stringify(a) === JSON.stringify(b);

export interface ImportResult { kind: 'flights' | 'training' | 'roster'; added: number; updated: number; unchanged: number; extra?: string }

export async function importFile(file: File): Promise<ImportResult> {
  // iPhone Files can rename or retype downloads, so detect by content: xlsx starts with "PK", a roster file with "{"
  const head = new Uint8Array(await file.slice(0, 4).arrayBuffer());
  if (head[0] === 0x50 && head[1] === 0x4b) return importWorkbook(file);
  const text = (await file.text()).replace(/^\uFEFF/, '').trim();
  if (text.startsWith('{')) {
    let d: any;
    try { d = JSON.parse(text); } catch { throw new Error('Roster file is damaged. Download it again.'); }
    return importRoster(d);
  }
  return importWorkbook(file);
}

export async function importWorkbook(file: File): Promise<ImportResult> {
  const XLSX = await import('xlsx');
  const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
  const rows = XLSX.utils.sheet_to_json<any[]>(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: false, defval: null });
  const kind = detectReport(rows);
  if (kind === 'flights') return importFlights(rows);
  if (kind === 'training') return importTraining(rows);
  throw new Error('Not a recognised EK export. Use the CrewLog Flight Time Report or the Training record.');
}

type W = { c: Coll; id: string; data: Record<string, unknown> | null };
const normFlt = (s: string) => (s || '').replace(/\D/g, '').replace(/^0+/, '');

function upsert(writes: W[], c: Coll, id: string, data: Record<string, unknown>, existing: any, counts: { added: number; updated: number; unchanged: number }) {
  if (!existing) { writes.push({ c, id, data: { ...data, updatedAt: Date.now() } }); counts.added++; }
  else if (!same(pick(existing, Object.keys(data)), data)) { writes.push({ c, id, data: { ...data, updatedAt: Date.now() } }); counts.updated++; }
  else counts.unchanged++;
}

function addPilot(writes: W[], id: string, name: string, extra: Record<string, string>) {
  if (state.settings.me?.id === id) return;
  const p = state.pilots[id];
  const queued = writes.find(w => w.c === 'pilots' && w.id === id);
  if (queued) { Object.assign(queued.data!, extra); return; }
  if (!p) writes.push({ c: 'pilots', id, data: { id, name, ...extra } });
  else if (Object.entries(extra).some(([k, v]) => v && (p as any)[k] !== v)) writes.push({ c: 'pilots', id, data: extra });
}

function importFlights(rows: any[][]): ImportResult {
  const rep = parseFlightReport(rows);
  if (rep.me && !same(rep.me, state.settings.me)) saveSettings({ me: rep.me });
  const meId = rep.me?.id || state.settings.me?.id;
  const counts = { added: 0, updated: 0, unchanged: 0 };
  const writes: W[] = [];
  const manual = Object.values(state.flights).filter(x => x.src === 'manual');
  for (const f of rep.flights) {
    let existing = state.flights[f.id];
    // A flight I logged by hand (maybe on a date one day off) becomes the EK record, keeping my notes and crew seats.
    const twin = manual.find(m => m.id !== f.id && normFlt(m.flt) === normFlt(f.flt) && m.from === f.from && m.to === f.to && Math.abs(Date.parse(m.date) - Date.parse(f.date)) <= 864e5);
    if (twin && !existing) {
      const { id: _id, ...rest } = twin;
      writes.push({ c: 'flights', id: f.id, data: { ...rest } });
      writes.push({ c: 'flights', id: twin.id, data: null });
      manual.splice(manual.indexOf(twin), 1);
      existing = twin;
    }
    // keep crew seat positions I set; EK does not export them
    if (existing?.crew) for (const c of f.crew) { const old = existing.crew.find(o => o.id === c.id); if (old?.pos) c.pos = old.pos; }
    upsert(writes, 'flights', f.id, pick(f, FLIGHT_FIELDS), twin ? undefined : existing, counts);
    for (const c of f.crew) if (c.id !== meId) addPilot(writes, c.id, c.name, { rank: c.rank });
  }
  bulk(writes);
  return { kind: 'flights', ...counts };
}

function importTraining(rows: any[][]): ImportResult {
  const rep = parseTrainingReport(rows);
  const counts = { added: 0, updated: 0, unchanged: 0 };
  const writes: W[] = [];
  for (const s of rep.sims) upsert(writes, 'sims', s.id, pick(s, SIM_FIELDS), state.sims[s.id], counts);
  for (const e of rep.events) upsert(writes, 'events', e.id, pick(e, EVENT_FIELDS), state.events[e.id], counts);
  for (const t of [...rep.sims, ...rep.events]) if (t.trainer) addPilot(writes, t.trainer.id, t.trainer.name, t.trainer.grade ? { grade: t.trainer.grade } : {});
  bulk(writes);
  return { kind: 'training', ...counts, extra: `${rep.sims.length} sims, ${rep.events.length} aircraft checks, ${rep.skipped} classroom skipped` };
}

/** Roster file made from the monthly roster: planned flights with block times. Replaces that month's plan. */
export function importRoster(d: any): ImportResult {
  if (d?.app !== 'ek-logbook-roster' || !/^\d{4}-\d{2}$/.test(d.month) || !Array.isArray(d.flights)) throw new Error('Not a logbook roster file.');
  const counts = { added: 0, updated: 0, unchanged: 0 };
  const writes: W[] = [];
  const ids = new Set<string>();
  for (const r of d.flights) {
    const flt = String(r.flt).padStart(4, '0');
    const id = `${r.date}_${flt}_${r.from}_${r.to}`;
    ids.add(id);
    const data = { date: r.date, month: d.month, flt, from: r.from, to: r.to, std: r.std || '', sta: r.sta || '', block: +r.block || 0, type: r.type || '388' };
    upsert(writes, 'roster', id, data, state.roster[id], counts);
  }
  // flights dropped from the new roster for this month are removed from the plan
  let removed = 0;
  for (const r of Object.values(state.roster)) if (r.month === d.month && !ids.has(r.id)) { writes.push({ c: 'roster', id: r.id, data: null }); removed++; }
  bulk(writes);
  return { kind: 'roster', ...counts, extra: removed ? `${removed} removed` : undefined };
}
