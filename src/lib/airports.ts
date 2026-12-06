// Airport lookup for the map. Built-in EK/Air Arabia airports first (data/airportGeo.json, by IATA), then the world
// list (data/worldAirports.json: ~5,000 airports with scheduled service, from OurAirports, public domain), loaded on
// demand and precached for offline. Codes can be IATA (PZU) or ICAO (HSPN).
import GEO from '../data/airportGeo.json';
import NAMES from '../data/airportNames.json';

type WorldRow = [lat: number, lon: number, country: string, iata: string, city: string];
export interface AirportInfo { code: string; lat: number; lon: number; country: string; city: string }

const geo = GEO as unknown as Record<string, [number, number, string]>;
const names = NAMES as Record<string, string>;
let world: Record<string, WorldRow> | null = null;
let byIata: Record<string, string> = {};

export async function loadWorld() {
  if (world) return;
  world = (await import('../data/worldAirports.json')).default as any;
  byIata = {};
  for (const [icao, r] of Object.entries(world!)) if (r[3] && !byIata[r[3]]) byIata[r[3]] = icao;
}
export const worldLoaded = () => !!world;

/** Info for an IATA or ICAO code; `code` comes back as IATA when the airport has one. */
export function airport(raw: string): AirportInfo | undefined {
  const c = raw.trim().toUpperCase();
  if (geo[c]) return { code: c, lat: geo[c][0], lon: geo[c][1], country: geo[c][2], city: names[c] || c };
  if (!world) return undefined;
  const icao = c.length === 3 ? byIata[c] : c;
  const r = icao ? world[icao] : undefined;
  if (!r) return undefined;
  const code = r[3] || icao!;
  if (geo[code]) return { code, lat: geo[code][0], lon: geo[code][1], country: geo[code][2], city: names[code] || code };
  return { code, lat: r[0], lon: r[1], country: r[2], city: r[4] || code };
}

/** Generic facts for an airport (OurAirports, public domain): shown wherever my own entry is empty. */
let facts: Record<string, [region: string, elev: string, runways: string]> | null = null;
export async function loadFacts() {
  await loadWorld();
  if (!facts) facts = (await import('../data/airportFacts.json')).default as any;
}
export function briefDefaults(code: string): Record<string, string> {
  if (!world || !facts) return {};
  const c = code.toUpperCase();
  const icao = c.length === 4 ? c : byIata[c];
  const f = icao ? facts[icao] : undefined;
  if (!icao || !f) return {};
  return { fact_icao: icao, fact_region: f[0], fact_elev: f[1], overview_runways: f[2] };
}
