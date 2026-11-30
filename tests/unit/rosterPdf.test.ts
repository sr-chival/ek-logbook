// Synthetic roster lines in the shape pdf.js gives for the EK "My Roster" PDF.
import { describe, it, expect } from 'vitest';
import { parseRosterLines, localToUtc } from '../../src/lib/rosterPdf';

const lines = [
  'My Roster', '1-12-2026 | to | 31-12-2026 | All times are in local',
  '01 Tue | XXR | 00:01 | DAY OFF (RSV CREW) | 23:59',
  '05 Sat | 01:10 | 203 | DXB | 02:35 | JFK | 08:15 | 14:40 | 08:45',
  '06 Sun', '5203 | 21:15 | 206 | JFK | 22:20 | MXP | 11:55 | 07:35 | 12:25', '07 Mon',
  '16 Wed', '17:45 | 212 | IAH | 19:00 | DXB | 19:45 | 14:45 | 20:15', '17 Thu',
  '31 Thu', '01 Fri | 01:00 | 001 | DXB | 02:30 | LHR | 06:30 | 08:00 | 07:00',
];

describe('roster pdf', () => {
  const r = parseRosterLines(lines);
  it('reads range and flights in UTC', () => {
    expect(r.start).toBe('2026-12-01');
    expect(r.flights.map(f => [f.date, f.flt, f.from, f.to, f.std, f.sta, f.block])).toEqual([
      ['2026-12-04', '0203', 'DXB', 'JFK', '22:35', '13:15', 880],
      ['2026-12-07', '0206', 'JFK', 'MXP', '03:20', '10:55', 455],
      ['2026-12-17', '0212', 'IAH', 'DXB', '01:00', '15:45', 885],
      ['2026-12-31', '0001', 'DXB', 'LHR', '22:30', '06:30', 480],
    ]);
  });
  it('handles DST', () => {
    expect(new Date(localToUtc('2026-07-01', '12:00', 'Europe/London')).toISOString().slice(11, 16)).toBe('11:00');
    expect(new Date(localToUtc('2026-01-01', '12:00', 'Europe/London')).toISOString().slice(11, 16)).toBe('12:00');
  });
  it('rejects other PDFs', () => expect(() => parseRosterLines(['hello'])).toThrow());
});

import { parseSeniority } from '../../src/lib/rosterPdf';
describe('seniority list', () => {
  const lines = [
    'Seniority List', 'Staff No | Name | Grade | Fleet | BID Group | DOJ',
    '111111 | ANNA TEST | CA | 380 | 1 | 15-Jan-04',
    '222222 | BOB SKIP | CA | 777 | 1 | 15-Jan-04',
    'JOSE MARIA FERNANDEZ', '333333 | FO | 380 | 4 | 10-Apr-22', 'RODRIGUEZ',
    '444444 | CARL AIRBUS | FO | 350 | 2 | 01-Jan-20',
  ];
  const r = parseSeniority(lines);
  it('keeps A380, skips 777 and 350, joins wrapped names', () => {
    expect(r.map(p => p.id)).toEqual(['111111', '333333']);
    expect(r[1]).toEqual({ id: '333333', name: 'Jose Maria Fernandez Rodriguez', rank: 'FO', fleet: '380', doj: '2022-04-10' });
    expect(r[0].doj).toBe('2004-01-15');
  });
  it('rejects other PDFs', () => expect(() => parseSeniority(['hello'])).toThrow());
});
