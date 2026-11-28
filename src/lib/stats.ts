import type { Flight, Sim, Prior, Settings, CrewMember } from './types';
import { daysAgo, addDays, today } from './time';

export const sum = <T,>(a: T[], f: (x: T) => number | undefined) => a.reduce((t, x) => t + (f(x) || 0), 0);
export function countBy<T>(a: T[], f: (x: T) => string | string[] | null | undefined): [string, number][] {
  const o: Record<string, number> = {};
  for (const x of a) for (const k of ([] as (string | null | undefined)[]).concat(f(x))) if (k) o[k] = (o[k] || 0) + 1;
  return Object.entries(o).sort((a, b) => b[1] - a[1]);
}

export const sortFlights = (fs: Record<string, Flight>) =>
  Object.values(fs).sort((a, b) => (b.date + (b.atd || '')).localeCompare(a.date + (a.atd || '')));
export const sortByDate = <T extends { date: string }>(xs: Record<string, T>) => Object.values(xs).sort((a, b) => b.date.localeCompare(a.date));

export const others = (f: Flight, meId?: string): CrewMember[] => (f.crew || []).filter(c => c.id !== meId);
export const captainOf = (f: Flight, meId?: string) => others(f, meId).find(c => c.rank === 'CA');

export const typeName = (code: string, s: Settings) => s.typeNames?.[code] || code;
export const simMinutes = (x: Sim, s: Settings) => (x.minutes ?? s.simMinutes) || 0;

export function computeStats(flights: Flight[], prior: Prior[], sims: Sim[], s: Settings) {
  const inRange = (from: string) => flights.filter(f => f.date >= from);
  const ldgs = flights.filter(f => f.ldg).map(f => f.date).sort().reverse();
  const priorMin = sum(prior, p => p.minutes);
  const block = sum(flights, f => f.block);

  // Type and role table (EK flights + prior experience)
  const tr: Record<string, { type: string; role: string; block: number; stick: number; sectors: number; ldg: number }> = {};
  const add = (type: string, role: string, b: number, st: number, n: number, l: number) => {
    const k = type + '|' + role;
    const r = tr[k] || (tr[k] = { type, role, block: 0, stick: 0, sectors: 0, ldg: 0 });
    r.block += b; r.stick += st; r.sectors += n; r.ldg += l;
  };
  for (const f of flights) add(typeName(f.type, s), f.role || '?', f.block, f.stick, 1, f.ldg ? 1 : 0);
  for (const p of prior) add(p.type || p.label, p.role || '?', p.minutes, 0, 0, p.landings || 0);

  return {
    priorMin, block, total: priorMin + block,
    stick: sum(flights, f => f.stick),
    sectors: flights.length,
    tko: flights.filter(f => f.tko).length,
    ldg: ldgs.length,
    d7: sum(inRange(daysAgo(6)), f => f.block),
    d28: sum(inRange(daysAgo(27)), f => f.block),
    d365: sum(inRange(daysAgo(364)), f => f.block),
    ytd: sum(inRange(today().slice(0, 4) + '-01-01'), f => f.block),
    ldg90: ldgs.filter(d => d >= daysAgo(89)).length,
    lastLdg: ldgs[0] as string | undefined,
    lapse: ldgs.length >= 3 ? addDays(ldgs[2], 90) : undefined,
    typeRole: Object.values(tr).sort((a, b) => b.block - a.block),
    simCount: sims.length,
    simMin: sum(sims, x => simMinutes(x, s)),
    lastSim: sims.map(x => x.date).sort().reverse()[0] as string | undefined,
  };
}
