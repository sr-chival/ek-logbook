// Pure parsers for the two EK portal exports. No Firestore here so they are unit-testable.
import { parseEkDate, toMin } from './time';
import type { CrewMember, Flight, Sim, TrainingEvent } from './types';

type Row = (string | number | null | undefined)[];
const str = (v: unknown) => (v == null ? '' : String(v).trim());
const splitCamel = (s: string) => s.replace(/([a-z])([A-Z])/g, '$1 $2').trim();
const titleCase = (s: string) => s.toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase());
export const cleanName = (s: string) => s.replace(/^[^\p{L}]+/u, '').trim();
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export function parseCrew(s: string): CrewMember[] {
  const out: CrewMember[] = [];
  const re = /([^,(]+)\((\d+)-([A-Z0-9]+)\)/g;
  let m;
  while ((m = re.exec(s || ''))) out.push({ name: cleanName(splitCamel(m[1].trim())), id: m[2], rank: m[3] });
  return out;
}

export interface FlightReport {
  me?: { id: string; name: string; rank: string };
  flights: Flight[];
}

/** CrewLog "Flight Time Report" xlsx rows (header:1 array form) */
export function parseFlightReport(rows: Row[]): FlightReport {
  const hi = rows.findIndex(r => str(r[0]) === 'Flight Date');
  if (hi < 0) throw new Error('This does not look like the CrewLog Flight Time Report (no "Flight Date" column).');
  const hdr = rows[hi].map(str);
  const col = (n: string) => hdr.indexOf(n);
  let me: FlightReport['me'];
  for (const r of rows.slice(0, hi)) {
    const mm = str(r[0]).match(/^([A-Z]+)\s*-\s*(.+?)\s*#(\d+)/);
    if (mm) me = { rank: mm[1], name: titleCase(mm[2]), id: mm[3] };
  }
  const seen = new Map<string, number>();
  const flights: Flight[] = [];
  for (const r of rows.slice(hi + 1)) {
    const date = parseEkDate(r[col('Flight Date')]);
    if (!date) continue;
    const g = (n: string) => str(r[col(n)]);
    const crew = parseCrew(g('Crew Name'));
    const mine = me && crew.find(c => c.id === me!.id);
    const f: Flight = {
      id: '',
      date, type: g('A/C Type'), flt: g('Flt No'), reg: g('A/C Reg'), from: g('From'), to: g('To'),
      atd: g('ATD'), ata: g('ATA'), block: toMin(g('Block')), stick: toMin(g('Stick')),
      tko: g('Take off').toUpperCase() === 'Y', ldg: g('Landing').toUpperCase() === 'Y',
      sdc: g('SDC') ? g('SDC').split(',').map(s => s.trim()).filter(Boolean) : [],
      crew, role: mine?.rank || me?.rank || '', src: 'ek',
    };
    // ID is stable across re-imports even if EK corrects times. Same flight/route twice a day gets a suffix.
    const base = `${f.date}_${f.flt}_${f.from}_${f.to}`;
    const n = (seen.get(base) || 0) + 1;
    seen.set(base, n);
    f.id = n === 1 ? base : `${base}_${n}`;
    flights.push(f);
  }
  return { me, flights };
}

export interface TrainingReport { sims: Sim[]; events: TrainingEvent[]; skipped: number }

const DEVICE: Record<string, string> = { 'FULL FLIGHT SIMULATOR': 'FFS', 'FIXED BASE DEVICES': 'FBS', 'FIXED BASE DEVICE': 'FBS' };

function parsePerson(s: string) {
  const m = s.replace(/^[-\s]+/, '').match(/^(.*?)\s*\((\d+)\)\s*$/);
  return m ? { name: titleCase(m[1].trim()), id: m[2] } : null;
}

/** EK "Training record" xlsx. Simulator sessions become Sims, aircraft events become TrainingEvents, classroom is skipped. */
export function parseTrainingReport(rows: Row[]): TrainingReport {
  const hi = rows.findIndex(r => str(r[0]) === 'Event Date');
  if (hi < 0) throw new Error('This does not look like the EK training record (no "Event Date" column).');
  const hdr = rows[hi].map(str);
  const col = (n: string) => hdr.indexOf(n);
  const sims: Sim[] = [], events: TrainingEvent[] = [];
  let skipped = 0;
  const seen = new Map<string, number>();
  for (const r of rows.slice(hi + 1)) {
    const date = parseEkDate(r[col('Event Date')]);
    if (!date) continue;
    const g = (n: string) => str(r[col(n)]);
    const resource = g('Resource').toUpperCase();
    const tp = parsePerson(g('Trainer'));
    const trainer = tp ? { ...tp, grade: g('Trainer Grade') } : undefined;
    const base = `${date}_${slug(g('Event'))}`;
    const n = (seen.get(base) || 0) + 1;
    seen.set(base, n);
    const id = n === 1 ? base : `${base}_${n}`;
    const common = {
      id, date, event: g('Event'), fleet: g('Fleet'), category: g('Footprint Type'),
      result: g('Result'), status: g('Status'), trainer,
    };
    if (DEVICE[resource]) {
      sims.push({ ...common, rank: g('Rank'), footprint: g('Footprint'), device: DEVICE[resource], src: 'ek' });
    } else if (resource === 'AIRCRAFT') {
      events.push(common);
    } else skipped++;
  }
  return { sims, events, skipped };
}

/** Detect which EK export a sheet is. */
export function detectReport(rows: Row[]): 'flights' | 'training' | null {
  for (const r of rows.slice(0, 40)) {
    if (str(r[0]) === 'Flight Date') return 'flights';
    if (str(r[0]) === 'Event Date') return 'training';
  }
  return null;
}
