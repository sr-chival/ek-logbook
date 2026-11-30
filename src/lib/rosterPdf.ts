// Reads the EK "My Roster" PDF (times in local). Pure functions here so they are unit-testable;
// the PDF text extraction itself lives in importer.ts.
import TZ from '../data/airportTz.json';

const tzOf = TZ as Record<string, string>;

export interface RosterPdfFlight { date: string; flt: string; from: string; to: string; std: string; sta: string; block: number; tzMissing?: boolean }
export interface RosterPdf { start: string; end: string; flights: RosterPdfFlight[]; unknownAirports: string[] }

const hhmm = (s: string) => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
const pad = (n: number) => String(n).padStart(2, '0');

/** Minutes east of UTC for a time zone at a given instant (handles DST). */
function offsetAt(tz: string, utcMs: number): number {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
    .formatToParts(new Date(utcMs)).reduce((o, p) => ((o[p.type] = p.value), o), {} as Record<string, string>);
  const asUtc = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour % 24, +parts.minute);
  return Math.round((asUtc - utcMs) / 60000);
}

/** Local wall time at an airport -> UTC epoch ms. */
export function localToUtc(date: string, time: string, tz: string): number {
  const [y, mo, d] = date.split('-').map(Number);
  const naive = Date.UTC(y, mo - 1, d) + hhmm(time) * 60000;
  let off = offsetAt(tz, naive);
  off = offsetAt(tz, naive - off * 60000); // second pass settles DST edges
  return naive - off * 60000;
}

const iso = (ms: number) => new Date(ms).toISOString();

/**
 * lines: the PDF's text rows, top to bottom, cells joined by " | ".
 * A flight row belongs to the most recent date row above it (the PDF centres multi-day cells between dates).
 */
export function parseRosterLines(lines: string[]): RosterPdf {
  const head = lines.join(' ').match(/(\d{1,2})-(\d{1,2})-(\d{4})\s*\|?\s*to\s*\|?\s*(\d{1,2})-(\d{1,2})-(\d{4})/);
  if (!head) throw new Error('This PDF is not an EK roster (no "from to" dates at the top).');
  const start = `${head[3]}-${pad(+head[2])}-${pad(+head[1])}`;
  const end = `${head[6]}-${pad(+head[5])}-${pad(+head[4])}`;
  let y = +head[3], m = +head[2], lastDay = 0, cur = '';
  const flights: RosterPdfFlight[] = [];
  const unknown = new Set<string>();
  const flightRe = /(\d{3,4})\s*\|\s*([A-Z]{3})\s*\|\s*(\d{2}:\d{2})\s*\|\s*([A-Z]{3})\s*\|\s*(\d{2}:\d{2})\s*\|\s*(\d{2}:\d{2})/;
  for (const line of lines) {
    const dm = line.match(/^(\d{2}) (Mon|Tue|Wed|Thu|Fri|Sat|Sun)\b/);
    if (dm) {
      const day = +dm[1];
      if (lastDay && day < lastDay) { m++; if (m > 12) { m = 1; y++; } }
      lastDay = day;
      cur = `${y}-${pad(m)}-${pad(day)}`;
    }
    const f = line.match(flightRe);
    if (!f || !cur) continue;
    const [, flt, from, dep, to, , blk] = f;
    const block = hhmm(blk);
    const tz = tzOf[from];
    if (!tz) unknown.add(from);
    const depUtc = localToUtc(cur, dep, tz || 'UTC');
    const arrUtc = depUtc + block * 60000;
    flights.push({
      date: iso(depUtc).slice(0, 10), flt: flt.padStart(4, '0'), from, to,
      std: iso(depUtc).slice(11, 16), sta: iso(arrUtc).slice(11, 16), block, ...(tz ? {} : { tzMissing: true }),
    });
  }
  return { start, end, flights, unknownAirports: [...unknown] };
}

/** Group pdf.js text items into rows (top to bottom), cells left to right. Watermark numbers are dropped. */
export function itemsToLines(pages: { str: string; x: number; y: number }[][], watermark?: string, keepSixDigits = false): string[] {
  const out: string[] = [];
  for (const items of pages) {
    const rows: { y: number; cells: { x: number; s: string }[] }[] = [];
    for (const it of items) {
      const s = it.str.trim();
      if (!s || s === watermark || (!keepSixDigits && /^\d{6}$/.test(s))) continue; // the staff number watermark
      let r = rows.find(r => Math.abs(r.y - it.y) <= 2);
      if (!r) rows.push((r = { y: it.y, cells: [] }));
      r.cells.push({ x: it.x, s });
    }
    rows.sort((a, b) => b.y - a.y);
    for (const r of rows) out.push(r.cells.sort((a, b) => a.x - b.x).map(c => c.s).join(' | '));
  }
  return out;
}

export interface SeniorityPilot { id: string; name: string; rank: string; fleet: string; doj: string }
const MONS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const titleCase = (s: string) => s.toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase());

/** EK crew portal "Seniority List" PDF. Rows: staff no | name | grade | fleet | bid group | DOJ. Long names wrap
 * onto the line above and below the row. Fleets in `skip` are left out. */
export function parseSeniority(lines: string[], skip = ['777', '350']): SeniorityPilot[] {
  if (!lines.slice(0, 12).some(l => /Staff No \| Name \| Grade \| Fleet/.test(l))) throw new Error('This PDF is not the EK seniority list.');
  const out: SeniorityPilot[] = [];
  for (let i = 0; i < lines.length; i++) {
    const c = lines[i].split(' | ');
    if (!/^\d{5,7}$/.test(c[0])) continue;
    let name: string, rank: string, fleet: string, doj: string;
    if (c.length >= 6) [, name, rank, fleet, , doj] = c;
    else if (c.length === 5 && /^(CA|FO)$/.test(c[1])) {
      // wrapped name: first half on the line above, rest on the line below
      [, rank, fleet, , doj] = c;
      const above = lines[i - 1] && !/^\d/.test(lines[i - 1]) ? lines[i - 1] : '';
      const below = lines[i + 1] && !/^\d/.test(lines[i + 1]) ? lines[i + 1] : '';
      name = `${above} ${below}`.trim();
    } else continue;
    if (!/^(CA|FO)$/.test(rank) || skip.includes(fleet)) continue;
    const m = (doj || '').match(/^(\d{2})-([A-Za-z]{3})-(\d{2})$/);
    const iso = m ? `${+m[3] > 60 ? 19 : 20}${m[3]}-${String(MONS.indexOf(m[2].toUpperCase()) + 1).padStart(2, '0')}-${m[1]}` : '';
    out.push({ id: c[0], name: titleCase(name.replace(/\s+/g, ' ').trim()), rank, fleet, doj: iso });
  }
  return out;
}
