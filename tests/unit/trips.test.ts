import { describe, it, expect } from 'vitest';
import { buildTrips, tripsWith, visits, pairedWith, myPos } from '../../src/lib/trips';
import { recency } from '../../src/lib/stats';
import { daysAgo } from '../../src/lib/time';
import type { Flight, CrewMember } from '../../src/lib/types';

const ME = '1';
let n = 0;
const fl = (date: string, from: string, to: string, crew: CrewMember[] = [], extra: Partial<Flight> = {}): Flight => ({
  id: 'f' + n++, date, type: '388', flt: '1', reg: '', from, to, atd: '10:00', ata: '', block: 600, stick: 600,
  tko: false, ldg: false, sdc: [], crew: [...crew, { name: 'Me', id: ME, rank: 'FO' }], role: 'FO', src: 'ek', ...extra,
});
const A = { name: 'A', id: 'a', rank: 'CA' }, B = { name: 'B', id: 'b', rank: 'CA' }, C = { name: 'C', id: 'c', rank: 'FO' };

describe('trips', () => {
  it('groups out-and-back, ground returns and shuttles', () => {
    const fs = [
      fl('2024-02-19', 'DXB', 'ICN', [A]), fl('2024-02-21', 'ICN', 'ICN', [A]), fl('2024-02-22', 'ICN', 'DXB', [A]),
      fl('2024-03-01', 'DXB', 'SYD', [B]), fl('2024-03-03', 'SYD', 'CHC', [B]), fl('2024-03-03', 'CHC', 'SYD', [B]), fl('2024-03-05', 'SYD', 'DXB', [B]),
      fl('2024-03-14', 'DXB', 'DXB', [A], { atd: '05:28' }), fl('2024-03-14', 'DXB', 'LAX', [A], { atd: '06:59' }), fl('2024-03-16', 'LAX', 'DXB', [A]),
    ];
    const t = buildTrips(fs, 'DXB');
    expect(t).toHaveLength(3);
    expect(tripsWith(t, ME)).toEqual({ a: 2, b: 1 });
    expect(visits(t)).toEqual({ ICN: 1, SYD: 1, CHC: 1, LAX: 1 });
  });
  it('pairs by seat on 4 pilot flights', () => {
    const f = fl('2024-01-01', 'DXB', 'JFK', [{ ...A, pos: 'op' }, { ...B, pos: 'aug' }, { ...C, pos: 'aug' }]);
    f.crew.find(c => c.id === ME)!.pos = 'op';
    expect(pairedWith(f, ME).map(c => c.id)).toEqual(['a']);
  });
  it('infers my seat from stick on old flights', () => {
    expect(myPos(fl('2024-01-01', 'DXB', 'SYD', [A, B, C], { block: 792, stick: 360 }), ME)).toBe('aug');
    expect(pairedWith(fl('2024-01-01', 'DXB', 'SYD', [A, B, C]), ME)).toHaveLength(3);
  });
});

describe('RNCY', () => {
  it('45 and 90 day rules', () => {
    const fs = [daysAgo(10), daysAgo(50), daysAgo(80), daysAgo(100)].map(d => fl(d, 'DXB', 'LHR', [], { tko: true, ldg: true }));
    const r = recency(fs);
    expect(r.d45.ok).toBe(true);
    expect(r.d90.ok).toBe(true);
    expect(r.d90.ldg).toBe(3);
    expect(recency(fs.slice(1)).d45.ok).toBe(false);
  });
});
