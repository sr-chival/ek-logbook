// App state, kept in sync with Firestore. Firestore's offline cache makes every read and write work
// with no connection; changes sync automatically when back online.
import { useEffect, useState } from 'preact/hooks';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection, doc, onSnapshot, setDoc, deleteDoc, writeBatch, getDocs, type Unsubscribe,
} from 'firebase/firestore';
import { auth, db } from './firebase';
import type { Flight, Sim, TrainingEvent, Pilot, Prior, Settings, RosterFlight, Place, Expiry } from './types';
import { DEFAULT_HOME_CARDS, DEFAULT_LIST_FIELDS } from './config';
import { cleanName } from './importEk';

export const SCHEMA_VERSION = 3;

export const DEFAULT_SETTINGS: Settings = {
  schemaVersion: SCHEMA_VERSION,
  theme: 'night',
  customThemes: [],
  homeCards: DEFAULT_HOME_CARDS.map(id => ({ id })),
  listFields: DEFAULT_LIST_FIELDS,
  simMinutes: 240,
  typeNames: { '388': 'A380', '77W': 'B777-300ER', '359': 'A350-900' },
  base: 'DXB',
};

export type Coll = 'flights' | 'sims' | 'events' | 'pilots' | 'prior' | 'roster' | 'places' | 'expiries';
export const COLLS: Coll[] = ['flights', 'sims', 'events', 'pilots', 'prior', 'roster', 'places', 'expiries'];

export interface State {
  authReady: boolean;
  user: User | null;
  loaded: boolean;              // first snapshot of every collection received
  pending: boolean;             // local writes not yet on the server
  fromCache: boolean;           // data came from the offline cache (no server contact yet)
  flights: Record<string, Flight>;
  sims: Record<string, Sim>;
  events: Record<string, TrainingEvent>;
  pilots: Record<string, Pilot>;
  prior: Record<string, Prior>;
  roster: Record<string, RosterFlight>;
  places: Record<string, Place>;
  expiries: Record<string, Expiry>;
  settings: Settings;
}

const empty = (): State => ({
  authReady: false, user: null, loaded: false, pending: false, fromCache: true,
  flights: {}, sims: {}, events: {}, pilots: {}, prior: {}, roster: {}, places: {}, expiries: {}, settings: { ...DEFAULT_SETTINGS },
});

export let state: State = empty();
const listeners = new Set<() => void>();
let raf = 0;
function emit() {
  // batch many snapshot callbacks into one render
  if (raf) return;
  raf = requestAnimationFrame(() => { raf = 0; listeners.forEach(l => l()); });
}
function set(p: Partial<State>) { state = { ...state, ...p }; emit(); }

export function useStore(): State {
  const [, force] = useState(0);
  useEffect(() => { const l = () => force(n => n + 1); listeners.add(l); return () => { listeners.delete(l); }; }, []);
  return state;
}

/* ---------- subscription ---------- */
let unsubs: Unsubscribe[] = [];
const meta: Record<string, { pending: boolean; cache: boolean; loaded: boolean }> = {};

/** When this device last had everything in step with the server (local clock, ms). */
export let lastSynced = Number((() => { try { return localStorage.getItem('last-synced'); } catch { return 0; } })()) || 0;
export function markSynced() { lastSynced = Date.now(); try { localStorage.setItem('last-synced', String(lastSynced)); } catch { /* private mode */ } emit(); }

function updateMeta() {
  const v = Object.values(meta);
  if (v.length && v.every(m => m.loaded && !m.pending && !m.cache)) markSynced();
  set({
    pending: v.some(m => m.pending),
    fromCache: v.some(m => m.cache),
    loaded: v.length === COLLS.length + 1 && v.every(m => m.loaded),
  });
}

const userPath = (...p: string[]) => ['users', state.user!.uid, ...p].join('/');

function start(uid: string) {
  stop();
  for (const c of COLLS) {
    unsubs.push(onSnapshot(collection(db!, 'users', uid, c), { includeMetadataChanges: true }, snap => {
      const map: Record<string, any> = {};
      snap.forEach(d => { map[d.id] = { ...d.data(), id: d.id }; });
      // tidy names from older imports (e.g. "- Woo Chang Wee")
      if (c === 'pilots') for (const x of Object.values(map)) if (x.name) x.name = cleanName(x.name);
      if (c === 'flights') for (const x of Object.values(map)) for (const m of x.crew || []) m.name = cleanName(m.name);
      meta[c] = { pending: snap.metadata.hasPendingWrites, cache: snap.metadata.fromCache, loaded: true };
      state = { ...state, [c]: map };
      updateMeta();
    }, err => console.error(c, err)));
  }
  unsubs.push(onSnapshot(doc(db!, 'users', uid, 'meta', 'settings'), { includeMetadataChanges: true }, snap => {
    const s = { ...DEFAULT_SETTINGS, ...(snap.data() as Partial<Settings> | undefined) };
    meta.settings = { pending: snap.metadata.hasPendingWrites, cache: snap.metadata.fromCache, loaded: true };
    state = { ...state, settings: s };
    updateMeta();
    // read the version that is stored, not the merged default. Settings created without one predate nothing
    // that v2 changed for this owner, so they count as v2 (v2 would reset the home card order).
    const stored = (snap.data() as any)?.schemaVersion ?? 2;
    if (snap.exists() && stored < SCHEMA_VERSION) migrate(s, stored);
  }, err => console.error('settings', err)));
}
function stop() {
  unsubs.forEach(u => u()); unsubs = [];
  for (const k of Object.keys(meta)) delete meta[k];
}

if (auth) {
  onAuthStateChanged(auth, user => {
    if (user) { state = { ...empty(), authReady: true, user }; start(user.uid); emit(); }
    else { stop(); set({ ...empty(), authReady: true }); }
  });
} else {
  state.authReady = true;
}

/* ---------- migrations ----------
 * When the data shape changes, bump SCHEMA_VERSION and add a step here that upgrades old data in place.
 * Never delete user data in a migration. */
function migrate(s: Settings, v: number) {
  const p: Partial<Settings> = { schemaVersion: SCHEMA_VERSION };
  // v2: redesign. New home card order (keep what was hidden), old built-in themes replaced.
  if (v < 2) {
    const hidden = new Set((s.homeCards || []).filter(c => c.hidden).map(c => c.id));
    p.homeCards = DEFAULT_HOME_CARDS.map(id => (hidden.has(id) ? { id, hidden: true } : { id }));
    if (!['night', 'green', 'gold', 'light'].includes(s.theme) && !s.customThemes?.some(t => t.id === s.theme)) p.theme = 'night';
  }
  // v3: airports from the owner's previous airline (Air Arabia, Sharjah base) for the map, unless already set
  if (v < 3 && !s.visitedExtra?.length) p.visitedExtra = ["BAH", "DOH", "KWI", "MCT", "SLL", "OHS", "RUH", "JED", "DMM", "MED", "AHB", "TIF", "TUU", "YNB", "ELQ", "HAS", "GIZ", "AJF", "AMM", "BEY", "BGW", "BSR", "EBL", "NJF", "IKA", "SYZ", "IFN", "MHD", "LRR", "BND", "AWZ", "TBZ", "CAI", "HBE", "HMB", "KRT", "NBO", "HGA", "SAW", "TZX", "KBP", "PRG", "DME", "TBS", "GYD", "EVN", "ALA", "NQZ", "TAS", "AMD", "BLR", "MAA", "CJB", "DEL", "HYD", "JAI", "COK", "CCU", "CCJ", "BOM", "NAG", "TRV", "KHI", "LHE", "ISB", "PEW", "MUX", "LYP", "SKT", "UET", "KBL", "DAC", "CGP", "KTM", "CMB", "SHJ"];
  saveSettings(p);
}

/* ---------- writes ----------
 * Writes are fire-and-forget: Firestore applies them locally at once (UI updates offline) and the promise
 * only resolves when the server confirms, which may be much later. */
function warn(e: unknown) { console.error(e); }

export function patch<T extends Coll>(c: T, id: string, data: Record<string, unknown>) {
  setDoc(doc(db!, userPath(c, id)), { ...data, updatedAt: Date.now() }, { merge: true }).catch(warn);
}
export function remove(c: Coll, id: string) { deleteDoc(doc(db!, userPath(c, id))).catch(warn); }
export function saveSettings(p: Partial<Settings>) {
  setDoc(doc(db!, userPath('meta', 'settings')), { ...p, updatedAt: Date.now() }, { merge: true }).catch(warn);
}

/** Many writes, chunked into batches. Each item is merged into its doc. */
export async function bulk(items: { c: Coll; id: string; data: Record<string, unknown> | null }[]) {
  for (let i = 0; i < items.length; i += 400) {
    const b = writeBatch(db!);
    for (const it of items.slice(i, i + 400)) {
      if (it.data === null) b.delete(doc(db!, userPath(it.c, it.id)));
      else b.set(doc(db!, userPath(it.c, it.id)), it.data, { merge: true });
    }
    b.commit().catch(warn); // don't await: offline commits resolve only once online
  }
}

export async function eraseAll() {
  for (const c of COLLS) {
    const snap = await getDocs(collection(db!, userPath(c)));
    const ids = snap.docs.map(d => d.id);
    for (let i = 0; i < ids.length; i += 400) {
      const b = writeBatch(db!);
      ids.slice(i, i + 400).forEach(id => b.delete(doc(db!, userPath(c, id))));
      b.commit().catch(warn);
    }
  }
  setDoc(doc(db!, userPath('meta', 'settings')), { ...DEFAULT_SETTINGS, updatedAt: Date.now() }).catch(warn);
}
