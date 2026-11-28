export const MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

/** minutes -> "H:MM" */
export function hm(m: number | undefined | null): string {
  let v = Math.round(m || 0);
  const s = v < 0 ? '-' : '';
  v = Math.abs(v);
  return s + Math.floor(v / 60) + ':' + String(v % 60).padStart(2, '0');
}

/** "H:MM", "HHHH: MM" or decimal hours -> minutes */
export function toMin(s: unknown): number {
  if (s == null || s === '') return 0;
  const t = String(s).trim();
  if (/^\d+(\.\d+)?$/.test(t)) return Math.round(parseFloat(t) * 60);
  const m = t.match(/^(\d+)\s*:\s*(\d{1,2})$/);
  return m ? +m[1] * 60 + +m[2] : 0;
}

/** "27-OCT-2026" / "03-Sep-2026" -> "2026-10-27" */
export function parseEkDate(s: unknown): string | null {
  const m = String(s ?? '').trim().match(/^(\d{1,2})-([A-Za-z]{3})-(\d{4})$/);
  if (!m) return null;
  const mi = MON.indexOf(m[2].toUpperCase());
  if (mi < 0) return null;
  return `${m[3]}-${String(mi + 1).padStart(2, '0')}-${m[1].padStart(2, '0')}`;
}

export function fmtDate(iso?: string): string {
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  const mon = MON[+m - 1];
  return `${+d} ${mon[0]}${mon.slice(1).toLowerCase()} ${y}`;
}

export const today = () => new Date().toISOString().slice(0, 10);
export const daysAgo = (n: number) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
export const addDays = (iso: string, n: number) => new Date(Date.parse(iso + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
export const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
