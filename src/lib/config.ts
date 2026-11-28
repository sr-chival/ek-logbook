// Registry of home screen cards and flight list fields. Users can show/hide/reorder these in More > Layout.
// To add a card: add it here and render it in screens/Home.tsx.
export const HOME_CARDS: Record<string, string> = {
  totals: 'Total time',
  recent: 'Recent hours',
  recency: 'Landing recency',
  typeRole: 'Time by type and role',
  training: 'Sims and checks',
  byYear: 'Block by year',
  destinations: 'Top destinations',
  crew: 'Most flown with',
  tails: 'Tails',
  sdc: 'Special duties',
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
