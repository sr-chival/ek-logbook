// Nationality: stored as ISO code (e.g. "GB"), shown as flag + name.
import C from '../data/countries.json';

export const COUNTRIES = C as Record<string, string>;
export const countryList = Object.entries(COUNTRIES).sort((a, b) => a[1].localeCompare(b[1]));
export const flag = (code?: string) => (code && code.length === 2 ? String.fromCodePoint(...[...code.toUpperCase()].map(c => 0x1f1e6 + c.charCodeAt(0) - 65)) : '');
export const countryName = (code?: string) => (code ? COUNTRIES[code] || code : '');
/** "United Kingdom" or "GB" or "uk" -> "GB" */
export function countryCode(text: string): string {
  const t = text.trim().toLowerCase();
  if (!t) return '';
  if (t === 'uk') return 'GB';
  if (t.length === 2 && COUNTRIES[t.toUpperCase()]) return t.toUpperCase();
  const hit = countryList.find(([, n]) => n.toLowerCase() === t) || countryList.find(([, n]) => n.toLowerCase().startsWith(t));
  return hit ? hit[0] : '';
}
