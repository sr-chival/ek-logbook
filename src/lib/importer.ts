// Turns parsed EK reports into Firestore writes. Only "imported" fields are written, so notes, tags,
// stars, ratings and sim lengths the user set are never overwritten. Unchanged records are skipped.
import { state, bulk, saveSettings, type Coll } from './store';
import { parseFlightReport, parseTrainingReport, detectReport } from './importEk';

const FLIGHT_FIELDS = ['date', 'type', 'flt', 'reg', 'from', 'to', 'atd', 'ata', 'block', 'stick', 'tko', 'ldg', 'sdc', 'crew', 'role', 'src'] as const;
const SIM_FIELDS = ['date', 'event', 'fleet', 'rank', 'category', 'footprint', 'device', 'result', 'status', 'trainer', 'src'] as const;
const EVENT_FIELDS = ['date', 'event', 'fleet', 'category', 'result', 'status', 'trainer'] as const;

const pick = (o: any, keys: readonly string[]) => { const r: any = {}; for (const k of keys) if (o[k] !== undefined) r[k] = o[k]; return r; };
const same = (a: any, b: any) => JSON.stringify(a) === JSON.stringify(b);

export interface ImportResult { kind: 'flights' | 'training'; added: number; updated: number; unchanged: number; extra?: string }

export async function importWorkbook(file: File): Promise<ImportResult> {
  const XLSX = await import('xlsx');
  const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
  const rows = XLSX.utils.sheet_to_json<any[]>(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: false, defval: null });
  const kind = detectReport(rows);
  if (kind === 'flights') return importFlights(rows);
  if (kind === 'training') return importTraining(rows);
  throw new Error('Not a recognised EK export. Use the CrewLog Flight Time Report or the Training record.');
}

type W = { c: Coll; id: string; data: Record<string, unknown> };

function upsert(writes: W[], c: Coll, id: string, data: Record<string, unknown>, existing: any, counts: { added: number; updated: number; unchanged: number }) {
  if (!existing) { writes.push({ c, id, data: { ...data, updatedAt: Date.now() } }); counts.added++; }
  else if (!same(pick(existing, Object.keys(data)), data)) { writes.push({ c, id, data: { ...data, updatedAt: Date.now() } }); counts.updated++; }
  else counts.unchanged++;
}

function addPilot(writes: W[], id: string, name: string, extra: Record<string, string>) {
  if (state.settings.me?.id === id) return;
  const p = state.pilots[id];
  const queued = writes.find(w => w.c === 'pilots' && w.id === id);
  if (queued) { Object.assign(queued.data, extra); return; }
  if (!p) writes.push({ c: 'pilots', id, data: { id, name, ...extra } });
  else if (Object.entries(extra).some(([k, v]) => v && (p as any)[k] !== v)) writes.push({ c: 'pilots', id, data: extra });
}

function importFlights(rows: any[][]): ImportResult {
  const rep = parseFlightReport(rows);
  if (rep.me && !same(rep.me, state.settings.me)) saveSettings({ me: rep.me });
  const meId = rep.me?.id || state.settings.me?.id;
  const counts = { added: 0, updated: 0, unchanged: 0 };
  const writes: W[] = [];
  for (const f of rep.flights) {
    upsert(writes, 'flights', f.id, pick(f, FLIGHT_FIELDS), state.flights[f.id], counts);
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
