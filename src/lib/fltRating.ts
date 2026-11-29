// Green / amber / red per flight number, stored on the place (airport) the flight serves.
import type { Place } from './types';

export type Light = 'g' | 'a' | 'r' | '';
export const fltKey = (flt: string) => String(+flt || flt);
export const LIGHT_COLOR: Record<string, string> = { g: 'var(--good)', a: 'var(--warn)', r: 'var(--bad)' };

export function lightMap(places: Record<string, Place>): Record<string, Light> {
  const out: Record<string, Light> = {};
  for (const p of Object.values(places)) for (const [k, v] of Object.entries(p.flights || {})) if (v) out[k] = v;
  return out;
}
