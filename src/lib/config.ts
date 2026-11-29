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

// Destination briefing. Each section's own key holds its "Notes" (these were the original single fields, so old notes carry over).
export const BRIEFING: { key: string; label: string; subs: [string, string][] }[] = [
  { key: 'overview', label: 'Overview', subs: [['overview_category', 'Category'], ['overview_runways', 'Runways'], ['overview_hours', 'Curfew and hours'], ['overview', 'Notes']] },
  { key: 'departure', label: 'Departure', subs: [['departure_sid', 'Runway and SID'], ['departure_noise', 'Noise abatement'], ['departure_eosid', 'Engine out'], ['departure_deice', 'De-icing'], ['departure', 'Notes']] },
  { key: 'enroute', label: 'Enroute', subs: [['enroute_fir', 'FIRs and overflight'], ['enroute_terrain', 'Terrain and escape'], ['enroute_diversion', 'Diversion airports'], ['enroute_datalink', 'Datalink and CPDLC'], ['enroute', 'Notes']] },
  { key: 'arrival', label: 'Arrival and approach', subs: [['arrival_star', 'STAR and expected approach'], ['arrival_lvo', 'LVO'], ['arrival_ga', 'Go-around'], ['arrival', 'Notes']] },
  { key: 'ground', label: 'Taxi and ground', subs: [['ground_taxi', 'Taxi routes'], ['ground_hotspots', 'Hotspots'], ['ground_stands', 'Stands and pushback'], ['ground_apu', 'APU'], ['ground', 'Notes']] },
  { key: 'weather', label: 'Weather and seasonal', subs: [['weather', 'Notes']] },
  { key: 'country', label: 'Country and ATC', subs: [['country_rt', 'RT'], ['country_units', 'Units and altimeter'], ['country_tl', 'Transition level'], ['country_speed', 'Speed limits'], ['country', 'Notes']] },
  { key: 'commsfail', label: 'Communication failure', subs: [['commsfail', 'Procedure']] },
  { key: 'company', label: 'Company and AOI', subs: [['company', 'Notes']] },
  { key: 'alternates', label: 'Alternates', subs: [['alternates', 'Notes']] },
  { key: 'threats', label: 'Threats and tips', subs: [['threats', 'Notes']] },
];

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
