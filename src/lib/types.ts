// Data model. Everything lives under users/{uid}/... in Firestore.
// Fields marked "imported" are owned by the EK import and may be overwritten on re-import.
// Fields marked "mine" are only ever written by the user and are never touched by an import.

// pos: which pair this pilot sat in on this sector. 'op' = operating, 'aug' = augmenting.
// Missing on old imported flights (EK does not say who sat with whom).
export interface CrewMember { name: string; id: string; rank: string; pos?: 'op' | 'aug' }

export interface Flight {
  id: string;
  // imported
  date: string;            // YYYY-MM-DD
  type: string;            // EK type code, e.g. "388"
  flt: string;
  reg: string;
  from: string;
  to: string;
  atd: string;             // HH:MM UTC
  ata: string;
  block: number;           // minutes
  stick: number;           // minutes
  tko: boolean;
  ldg: boolean;
  sdc: string[];
  crew: CrewMember[];
  role: string;            // my rank on this flight (FO, CA, SFO...)
  src: 'ek' | 'manual';
  // mine
  ulr?: boolean;
  note?: string;
  tags?: string[];
  star?: boolean;
  updatedAt?: number;
}

export interface Sim {
  id: string;
  // imported
  date: string;
  event: string;
  fleet: string;           // A380, B777...
  rank: string;
  category: string;        // RECURRENT, RE-QUALIFICATION...
  footprint: string;
  device: string;          // FFS | FBS
  result: string;
  status: string;
  trainer?: { name: string; id: string; grade: string };
  src: 'ek' | 'manual';
  // mine
  minutes?: number | null; // null = use default sim length from settings
  note?: string;
  tags?: string[];
  star?: boolean;
  updatedAt?: number;
}

// Training events done in the aircraft (line checks, LEoC...). Shown on the matching flight by date.
export interface TrainingEvent {
  id: string;
  date: string;
  event: string;
  fleet: string;
  category: string;
  result: string;
  status: string;
  trainer?: { name: string; id: string; grade: string };
}

export interface Pilot {
  id: string;
  name: string;
  rank?: string;
  grade?: string;          // trainer grade (TRE, TRI, SFI...)
  fleet?: string;          // from the seniority list
  doj?: string;            // date joined EK, from the seniority list
  nat?: string;            // nationality, ISO code (mine)
  // mine
  note?: string;
  rating?: number;
  tags?: string[];
  updatedAt?: number;
}

export interface Prior {
  id: string;
  label: string;
  from: string;
  to: string;
  minutes: number;
  type: string;            // aircraft type(s), free text
  role: string;            // PIC / SIC / Student / Mixed
  landings?: number;
  note?: string;
  updatedAt?: number;
}

// Planned flight from a roster file. Logged flights with the same id replace it.
export interface RosterFlight {
  id: string;              // same format as Flight ids: date_flt_from_to
  date: string;
  month: string;           // YYYY-MM the roster belongs to
  flt: string;
  from: string;
  to: string;
  std: string;             // HH:MM UTC
  sta: string;
  block: number;           // minutes
  type?: string;
}

// Notes per airport (doc id = IATA code). Field keys come from PLACE_FIELDS in lib/config.ts.
export interface Place {
  id: string;
  layover?: Record<string, string>;
  briefing?: Record<string, string>;
  rating?: number;                          // destination, 0 to 5 in halves
  flights?: Record<string, 'g' | 'a' | 'r' | ''>; // flight number (no leading zeros) -> green / amber / red
  updatedAt?: number;
}

// Licence, medical, checks, documents. Expiry is either a fixed date, or last done + months.
// link: last done is taken from the training data automatically ('ebt' = latest EBT/LPC sim, 'linecheck' = latest line check).
export interface Expiry {
  id: string;
  name: string;
  expires?: string;        // fixed expiry date
  last?: string;           // last done (manual)
  months?: number;         // validity from last done
  link?: '' | 'ebt' | 'linecheck';
  warn?: number;           // days before expiry to turn amber (default 60)
  note?: string;
  order?: number;
  updatedAt?: number;
}

export interface CustomTheme { id: string; name: string; vars: Record<string, string> }

export interface HomeCard { id: string; hidden?: boolean }

export interface Settings {
  schemaVersion: number;
  theme: string;
  customThemes: CustomTheme[];
  homeCards: HomeCard[];
  listFields: string[];
  simMinutes: number;
  me?: { id: string; name: string; rank: string };
  typeNames: Record<string, string>;
  base: string;            // home base, trips start and end here
  showRatings?: boolean;   // pilot ratings visible (off by default)
  briefExtra?: Record<string, { key: string; label: string }[]>; // my own briefing fields per section ('facts' or a section key)
  briefHidden?: string[];
  visitedExtra?: string[];  // airports I've been to outside this logbook (map only)  // built-in briefing fields I switched off
  updatedAt?: number;
}
