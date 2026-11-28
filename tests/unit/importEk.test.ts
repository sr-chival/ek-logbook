// Synthetic data only. Never commit real logbook exports to this public repo.
import { describe, it, expect } from 'vitest';
import { parseFlightReport, parseTrainingReport, detectReport, parseCrew } from '../../src/lib/importEk';
import { hm, toMin, parseEkDate } from '../../src/lib/time';

const HDR = ['Flight Date', 'A/C Type', 'Flt No', 'A/C Reg', 'From', 'To', 'ATD', 'ATA', 'Block', 'Stick', 'Take off', 'Landing', 'SDC', 'Crew Name', 'DE Time'];
const flightRows = [
  ['Flight Time Report'],
  ['FO - JOHN TEST PILOT #111111'],
  ['From:', '01-Nov-2021'],
  [],
  HDR,
  ['27-OCT-2026', '388', '0372', 'A6EOG', 'DXB', 'BKK', '05:42', '12:01', '06:19', '06:19', 'Y', 'Y', 'M', 'AnnaCaptain(222222-CA),JohnTestPilot(111111-FO)', null],
  ['14-MAR-2024', '388', '0215', 'A6EVF', 'DXB', 'DXB', '05:28', '06:12', '00:44', '00:44', null, null, null, 'BobSmith(333333-CA),JohnTestPilot(111111-FO)', null],
  ['14-MAR-2024', '388', '0215', 'A6EVF', 'DXB', 'LAX', '06:59', '22:42', '15:43', '15:43', 'Y', null, 'R,RNCY', 'BobSmith(333333-CA),JohnTestPilot(111111-FO)', null],
];

describe('time', () => {
  it('converts', () => {
    expect(toMin('2463: 32')).toBe(2463 * 60 + 32);
    expect(toMin('1.5')).toBe(90);
    expect(hm(379)).toBe('6:19');
    expect(parseEkDate('03-Sep-2026')).toBe('2026-09-03');
    expect(parseEkDate('nonsense')).toBeNull();
  });
});

describe('flight report', () => {
  const r = parseFlightReport(flightRows);
  it('reads the pilot', () => expect(r.me).toEqual({ rank: 'FO', name: 'John Test Pilot', id: '111111' }));
  it('reads flights', () => {
    expect(r.flights).toHaveLength(3);
    const f = r.flights[0];
    expect(f).toMatchObject({ date: '2026-10-27', flt: '0372', from: 'DXB', to: 'BKK', block: 379, tko: true, ldg: true, role: 'FO', sdc: ['M'] });
    expect(f.crew[0]).toEqual({ name: 'Anna Captain', id: '222222', rank: 'CA' });
  });
  it('keeps air returns separate', () => {
    expect(new Set(r.flights.map(f => f.id)).size).toBe(3);
    expect(r.flights[2].sdc).toEqual(['R', 'RNCY']);
  });
  it('ids are stable when EK corrects times', () => {
    const edited = flightRows.map(x => [...x]); edited[5][6] = '05:50';
    expect(parseFlightReport(edited).flights[0].id).toBe(r.flights[0].id);
  });
  it('detects', () => expect(detectReport(flightRows)).toBe('flights'));
  it('rejects other files', () => expect(() => parseFlightReport([['x']])).toThrow());
  it('parses crew with long names', () => expect(parseCrew('HermannErwinWagnerHaro(483253-FO)')[0].name).toBe('Hermann Erwin Wagner Haro'));
});

describe('training record', () => {
  const rows = [
    ['Event Date', 'Event', ' Fleet', 'Rank', 'Footprint Type', 'Footprint', 'Resource', 'Result', 'Status', 'Trainee ', 'Trainer ', 'Trainer Grade'],
    ['03-Sep-2026', 'Manual Handling Module 1', 'A380', 'FO', 'RECURRENT', 'RECURRENT ASSESSMENT AND TRAINING', 'FULL FLIGHT SIMULATOR', 'Completed', 'Objectives Achieved', 'JOHN TEST PILOT (111111)', 'PETER O\'NEIL-SMITH (408459)', 'AOCI38'],
    ['23-May-2026', 'LINE EVALUATION OF COMPETENCE', 'A380', 'FO', 'RECURRENT', 'LEOC', 'AIRCRAFT', 'Completed', 'Pass', 'JOHN TEST PILOT (111111)', 'OLIVIER DUBOIS (473536)', 'AOCI38'],
    ['26-Jan-2026', 'Annual CRM', 'A380', 'FO', 'RECURRENT', 'ACTT', 'CLASSROOM', 'Attended', 'Attended', 'JOHN TEST PILOT (111111)', 'X Y (1)', null],
    ['16-Jul-2022', 'Recall A', 'A380', 'FO', 'RE-QUALIFICATION', 'LONG RECALL', 'FIXED BASE DEVICES', 'Completed', 'Objectives Achieved', 'JOHN TEST PILOT (111111)', '- WOO CHANG WEE (388487)', null],
  ];
  const r = parseTrainingReport(rows);
  it('splits sims, aircraft checks, classroom', () => {
    expect(r.sims.map(s => s.device)).toEqual(['FFS', 'FBS']);
    expect(r.events).toHaveLength(1);
    expect(r.skipped).toBe(1);
  });
  it('reads trainers', () => {
    expect(r.sims[0].trainer).toEqual({ name: "Peter O'Neil-Smith", id: '408459', grade: 'AOCI38' });
    expect(r.sims[1].trainer?.name).toBe('Woo Chang Wee');
  });
  it('detects', () => expect(detectReport(rows)).toBe('training'));
});
