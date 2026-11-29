// Expiry dates: fixed, or last done + months. Last done can come from the training data.
import type { Expiry, Sim, TrainingEvent } from './types';
import { today, daysBetween } from './time';

export const STANDARD: Partial<Expiry>[] = [
  { name: 'Medical' }, { name: 'Licence' }, { name: 'LPC / OPC', link: 'ebt' }, { name: 'Line check', link: 'linecheck' },
  { name: 'ELP' }, { name: 'EK ID' }, { name: 'Passport' }, { name: 'US visa' }, { name: 'SEP' }, { name: 'DG' }, { name: 'CRM' },
];

const addMonths = (iso: string, m: number) => {
  const d = new Date(iso + 'T00:00:00Z'); const day = d.getUTCDate();
  d.setUTCMonth(d.getUTCMonth() + m);
  if (d.getUTCDate() < day) d.setUTCDate(0); // 31 Jan + 1 month = 28/29 Feb
  return d.toISOString().slice(0, 10);
};

export function lastDone(x: Expiry, sims: Sim[], events: TrainingEvent[]): string | undefined {
  let auto: string | undefined;
  if (x.link === 'ebt') auto = sims.filter(s => /ebt|lpc|opc|proficiency/i.test(s.event)).map(s => s.date).sort().pop();
  if (x.link === 'linecheck') auto = events.filter(e => /line (evaluation|check)|leoc/i.test(e.event)).map(e => e.date).sort().pop();
  return [auto, x.last].filter(Boolean).sort().pop() as string | undefined;
}

export function expiryOf(x: Expiry, sims: Sim[], events: TrainingEvent[]) {
  const last = lastDone(x, sims, events);
  const date = x.expires || (last && x.months ? addMonths(last, x.months) : undefined);
  const left = date ? daysBetween(today(), date) : undefined;
  const status: 'none' | 'good' | 'warn' | 'bad' = left == null ? 'none' : left < 0 ? 'bad' : left <= Math.min(14, x.warn ?? 60) ? 'bad' : left <= (x.warn ?? 60) ? 'warn' : 'good';
  return { date, left, last, status };
}

export const leftText = (left?: number) => left == null ? '' : left < 0 ? 'Expired' : left === 0 ? 'Today' : left < 60 ? `${left} d` : left < 730 ? `${Math.round(left / 30.4)} mo` : `${(left / 365).toFixed(1)} y`;
