// Trips: sectors grouped from leaving base to getting back to base. Used for "people and places" stats,
// so an out-and-back, an air return, a ground return (ICN-ICN) or a shuttle (SYD-CHC-SYD) counts once.
// The legal sector count in the logbook totals is not affected.
import type { Flight, CrewMember } from './types';

export interface Trip { id: string; flights: Flight[]; dests: string[]; start: string; end: string }

const key = (f: Flight) => f.date + (f.atd || '');
const dayGap = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / 864e5;

export function buildTrips(all: Flight[], base: string): Trip[] {
  const fs = [...all].sort((a, b) => key(a).localeCompare(key(b)));
  const trips: Trip[] = [];
  let cur: Flight[] = [];
  const close = () => {
    if (!cur.length) return;
    const dests = [...new Set(cur.flatMap(f => [f.from, f.to]).filter(a => a && a !== base))];
    trips.push({ id: cur[0].id, flights: cur, dests, start: cur[0].date, end: cur[cur.length - 1].date });
    cur = [];
  };
  for (const f of fs) {
    const prev = cur[cur.length - 1];
    // a long gap means the previous trip is over even if it never got back to base in the data
    if (prev && dayGap(prev.date, f.date) > 6) close();
    // leaving base after being away means a new trip
    if (cur.length && f.from === base && f.to !== base && cur.some(x => x.to !== base || x.from !== base) && cur[cur.length - 1].to === base) close();
    cur.push(f);
    if (f.to === base && f.from !== base) close();
  }
  close();
  return trips;
}

/** My crew entry. Old EK flights have no positions, but stick < block means I was augmenting. */
export function myPos(f: Flight, meId?: string): 'op' | 'aug' | undefined {
  const me = (f.crew || []).find(c => c.id === meId);
  if (me?.pos) return me.pos;
  if ((f.crew || []).length >= 3) return f.stick < f.block ? 'aug' : 'op';
  return undefined;
}

/** The pilots I actually sat with on this sector. Without positions, everyone on board counts. */
export function pairedWith(f: Flight, meId?: string): CrewMember[] {
  const others = (f.crew || []).filter(c => c.id !== meId);
  const mine = myPos(f, meId);
  if (mine && others.some(c => c.pos)) return others.filter(c => (c.pos || 'op') === mine);
  return others;
}

/** Trips per pilot (only counting sectors where we were paired). */
export function tripsWith(trips: Trip[], meId?: string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const t of trips) {
    const ids = new Set(t.flights.flatMap(f => pairedWith(f, meId).map(c => c.id)));
    ids.forEach(id => (out[id] = (out[id] || 0) + 1));
  }
  return out;
}

/** Visits per airport = trips that went there. */
export function visits(trips: Trip[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const t of trips) for (const a of t.dests) out[a] = (out[a] || 0) + 1;
  return out;
}

const depMs = (f: Flight) => Date.parse(`${f.date}T${f.atd || '00:00'}:00Z`);
/** Flight ids that are part of a turnaround: out and back with under 6 hours on the ground. */
export function turnarounds(trips: Trip[]): Set<string> {
  const out = new Set<string>();
  for (const t of trips) {
    const legs = t.flights.filter(f => f.from !== f.to);
    if (legs.length !== 2 || legs[0].to !== legs[1].from) continue;
    const ground = depMs(legs[1]) - (depMs(legs[0]) + legs[0].block * 60000);
    if (ground >= 0 && ground < 6 * 3600000) t.flights.forEach(f => out.add(f.id));
  }
  return out;
}
