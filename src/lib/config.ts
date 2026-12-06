// Registry of home screen cards and flight list fields. Users can show/hide/reorder these in More > Layout.
// To add a card: add it here and render it in screens/Home.tsx.
export const HOME_CARDS: Record<string, string> = {
  totals: 'Total time',
  recent: 'This month and 365 days',
  next: 'Next flight',
  recency: 'RNCY',
  expiry: 'Expiries',
  crew: 'Most flown with',
  destinations: 'Destinations',
  byYear: 'By year',
  training: 'Sims',
  typeRole: 'Type',
  tails: 'Tails',
};
export const DEFAULT_HOME_CARDS = Object.keys(HOME_CARDS);

export const LIST_FIELDS: Record<string, string> = {
  flt: 'Flight number',
  reg: 'Registration',
  captain: 'Captain',
  sdc: 'Special duty codes',
  stick: 'Stick time',
  tags: 'Tags',
  times: 'ATD / ATA',
};
export const DEFAULT_LIST_FIELDS = ['flt', 'reg', 'captain', 'sdc'];

// Place notes. Change labels freely; keys are stored, so never rename a key (add new ones instead).
export const PLACE_FIELDS = {
  layover: [['hotel', 'Hotel'], ['food', 'Food'], ['gym', 'Gym and running'], ['transport', 'Getting around'], ['tips', 'Tips']],
} as const;

// Destination briefing. Keys are stored: never rename one (old keys like 'overview_category' are kept on purpose).
// A section's own key is its "Notes". Field types: text (default), rt = radio call (shown highlighted),
// table = one "left: right" per line (MROT exits, SID shortcuts), yn = Yes/No, abc = Cat A/B/C.
export type BriefField = [key: string, label: string, type?: 'text' | 'rt' | 'table' | 'yn' | 'abc', hint?: string];
export const BRIEF_FACTS: BriefField[] = [
  ['overview_category', 'Category', 'abc'], ['fact_icao', 'ICAO'], ['fact_region', 'Region'], ['fact_elev', 'Elevation'],
  ['fact_msa', 'MSA'], ['fact_bestapp', 'Best approach'], ['overview_runways', 'Runways', 'table'], ['fact_gates', 'Gates'],
  ['fact_brakecool', 'Brake cooling', 'yn'], ['fact_reti', 'RETI', 'yn'], ['fact_reto', 'RETO', 'yn'],
  ['fact_gha', 'Handling and frequency'], ['fact_company', 'Company call'], ['overview_hours', 'Curfew and hours'],
];
export const BRIEFING: { key: string; label: string; subs: BriefField[] }[] = [
  { key: 'arrival', label: 'Arrival and approach', subs: [
    ['arrival_star', 'STAR and expected approach'], ['arrival_restrict', 'Restrictions'], ['arrival_rt', 'Tower handover call', 'rt'],
    ['arrival_mrot', 'MROT', 'table', '27R: A10E, max A11'], ['arrival_cda', 'CDA'], ['arrival_lvo', 'LVO'], ['arrival_ga', 'Go-around'], ['arrival', 'Notes']] },
  { key: 'departure', label: 'Departure', subs: [
    ['departure_dcl', 'DCL'], ['departure_rt', 'First contact call', 'rt'], ['departure_shortcut', 'Max shortcut', 'table', 'VUTEB 4D: 45 nm'],
    ['departure_sid', 'Runway and SID'], ['departure_noise', 'Noise abatement'], ['departure_eosid', 'Engine out'], ['departure_deice', 'De-icing'], ['departure', 'Notes']] },
  { key: 'ground', label: 'Taxi and ground', subs: [['ground_taxi', 'Taxi routes'], ['ground_hotspots', 'Hotspots'], ['ground_stands', 'Stands and pushback'], ['ground_apu', 'APU'], ['ground', 'Notes']] },
  { key: 'general', label: 'General (AOI)', subs: [['general', 'Notes']] },
  { key: 'enroute', label: 'Enroute', subs: [['enroute_fir', 'FIRs and overflight'], ['enroute_terrain', 'Terrain and escape'], ['enroute_diversion', 'Diversion airports'], ['enroute_datalink', 'Datalink and CPDLC'], ['enroute', 'Notes']] },
  { key: 'country', label: 'Country and ATC', subs: [['country_rt', 'RT'], ['country_units', 'Units and altimeter'], ['country_tl', 'Transition level'], ['country_speed', 'Speed limits'], ['country', 'Notes']] },
  { key: 'commsfail', label: 'Communication failure', subs: [['commsfail', 'Procedure']] },
  { key: 'weather', label: 'Weather and seasonal', subs: [['weather', 'Notes']] },
  { key: 'company', label: 'Company', subs: [['company', 'Notes']] },
  { key: 'alternates', label: 'Alternates', subs: [['alternates', 'Notes']] },
  { key: 'threats', label: 'Threats and tips', subs: [['threats', 'Notes']] },
  // kept so notes typed before the facts block existed still show
  { key: 'overview', label: 'Overview notes', subs: [['overview', 'Notes']] },
];

/** Section order for the brief: arriving puts arrival first, departing puts departure first. */
export const BRIEF_ORDER = {
  arr: ['arrival', 'ground', 'general', 'country', 'commsfail', 'threats', 'weather', 'alternates', 'company', 'overview', 'departure', 'enroute'],
  dep: ['departure', 'ground', 'general', 'enroute', 'country', 'commsfail', 'threats', 'weather', 'alternates', 'company', 'overview', 'arrival'],
};

// Instructor titles shown for pilots. EK training record grades (AOCI38, AOCE38...) map onto these.
export const GRADES = ['TRI', 'TRE', 'SFI', 'SFE', 'LTC', 'STC'];
export function gradeLabel(g?: string): string {
  if (!g) return '';
  const u = g.toUpperCase();
  if (GRADES.includes(u)) return u;
  if (/^AOCFI|^IAOCFI/.test(u)) return 'SFI';
  if (/^AOCFE|^IAOCFE/.test(u)) return 'SFE';
  if (/^AOCI|^IAOCI/.test(u)) return 'TRI';
  if (/^AOCE|^IAOCE|^AOCSE/.test(u)) return 'TRE';
  if (/^AOCL|^IAOCL|^L2$/.test(u)) return 'LTC';
  return u;
}

import type { Settings } from './types';
/** The briefing template with my own fields added and switched-off fields removed. Own fields go before "Notes". */
export function briefTemplate(st: Settings) {
  const hidden = new Set(st.briefHidden || []);
  const extra = (k: string): BriefField[] => (st.briefExtra?.[k] || []).map(f => [f.key, f.label] as BriefField);
  const facts = [...BRIEF_FACTS.filter(([k]) => !hidden.has(k)), ...extra('facts')];
  const sections = BRIEFING.map(sec => {
    const own = sec.subs.filter(([k]) => !hidden.has(k) || k === sec.key);
    const notesAt = own.findIndex(([k]) => k === sec.key);
    const subs = notesAt < 0 ? [...own, ...extra(sec.key)] : [...own.slice(0, notesAt), ...extra(sec.key), ...own.slice(notesAt)];
    return { ...sec, subs };
  });
  return { facts, sections };
}
