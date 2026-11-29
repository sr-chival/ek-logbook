import { describe, it, expect } from 'vitest';
import { expiryOf } from '../../src/lib/expiry';
import type { Sim, TrainingEvent } from '../../src/lib/types';

const sim = (date: string, event: string) => ({ id: date, date, event } as Sim);
describe('expiry', () => {
  it('fixed date', () => expect(expiryOf({ id: 'a', name: 'Medical', expires: '2030-01-01' }, [], []).date).toBe('2030-01-01'));
  it('last done plus months, clamps month end', () => expect(expiryOf({ id: 'a', name: 'X', last: '2026-01-31', months: 1 }, [], []).date).toBe('2026-02-28'));
  it('takes last done from training data', () => {
    const sims = [sim('2026-07-10', 'EBT MODULE 6 - SESSION 2'), sim('2026-09-03', 'Manual Handling Module 1')];
    const ev = [{ id: 'l', date: '2026-05-23', event: 'LINE EVALUATION OF COMPETENCE' } as TrainingEvent];
    expect(expiryOf({ id: 'a', name: 'LPC', months: 6, link: 'ebt' }, sims, ev).date).toBe('2027-01-10');
    expect(expiryOf({ id: 'b', name: 'LC', months: 12, link: 'linecheck' }, sims, ev).date).toBe('2027-05-23');
  });
  it('status', () => {
    expect(expiryOf({ id: 'a', name: 'X', expires: '2000-01-01' }, [], []).status).toBe('bad');
    expect(expiryOf({ id: 'a', name: 'X' }, [], []).status).toBe('none');
  });
});
