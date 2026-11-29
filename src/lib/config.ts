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

// Place notes. Change labels freely; keys are stored, so don't rename keys (add new ones instead).
export const PLACE_FIELDS = {
  layover: [['hotel', 'Hotel'], ['food', 'Food'], ['gym', 'Gym and running'], ['transport', 'Getting around'], ['tips', 'Tips']],
  briefing: [['departure', 'Departure'], ['arrival', 'Arrival and approach'], ['ground', 'Taxi and ground'], ['country', 'Country rules'], ['company', 'Company and AOI'], ['threats', 'Threats']],
} as const;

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
