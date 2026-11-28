// Registry of home screen cards and flight list fields. Users can show/hide/reorder these in More > Layout.
// To add a card: add it here and render it in screens/Home.tsx.
export const HOME_CARDS: Record<string, string> = {
  totals: 'Total time',
  recent: 'This month and 365 days',
  next: 'Next flight',
  recency: 'RNCY',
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
