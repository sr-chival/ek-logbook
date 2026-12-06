# EK Logbook

Personal pilot logbook PWA for one user (EK A380 FO). Used on iPhone and iPad as a home screen app.
It must work fully offline and sync between devices. The owner keeps asking for changes over months
and years, so keep the code easy to change and never break or lose existing data.

## How the owner wants to work
- Direct, short answers. No em dashes anywhere (code comments, UI text, commits, chat).
- Think from the end result backwards. Don't ship something that only half works and let them find out.
- They are not a developer. Give exact click-by-click steps for anything they must do themselves.
- Test on phone and iPad sizes before saying something is done. Show screenshots of every changed screen.

## Stack
- Vite + Preact + TypeScript. No router library: hash routes in `src/app.tsx`.
- Firebase Auth (email + password only; Google sign-in breaks in iOS home screen apps) and
  Firestore with `persistentLocalCache` = full offline copy on each device, syncs automatically.
- `vite-plugin-pwa` precaches the whole app (including the lazy `xlsx` chunk) so it opens with no signal.
  New versions use workbox `skipWaiting` + `clientsClaim`: they take over by themselves and are used from the next app
  open (iOS got stuck on a waiting worker before). `components/UpdateBanner.tsx` offers a reload when one took over;
  it never reloads by itself. More > Account "Sync and update" (`lib/update.ts`) reconnects Firestore and reloads into
  a newer version if there is one. Version = build time (UTC), shown on that row.
- Hosted on GitHub Pages, deployed by `.github/workflows/deploy.yml` on every push to `main`.
  Pages source must be set to "GitHub Actions".

## Data (Firestore, all under `users/{uid}/`)
- `flights`, `sims`, `events` (aircraft checks), `pilots`, `prior`, `roster` (planned flights), and `meta/settings`. Shapes in `src/lib/types.ts`.
- Imported fields vs user fields: EK imports (`src/lib/importer.ts`) only write imported fields with
  merge, so notes, tags, stars, ratings and sim lengths are never overwritten. Unchanged records are skipped.
- Flight id = `date_flt_from_to` (+ `_2` for duplicates). Do not change ID formats: it would duplicate data.
- Schema changes: bump `SCHEMA_VERSION` in `src/lib/store.ts` and add a migration in `migrate()`. Never delete user data.
  Migrations read the STORED `schemaVersion` (missing = 2), never the merged default.
- Writes are fire-and-forget (`patch`, `bulk`): never `await` a Firestore write in UI code, it hangs offline.

## EK exports
- CrewLog "Flight Time Report" xlsx: header row starts with `Flight Date`. Pilot line `FO - NAME #staffno`.
- "Training record" xlsx: header `Event Date`. FFS and fixed base become sims, AIRCRAFT become checks
  (shown on the flight that day), CLASSROOM is skipped on purpose (owner's choice).
- Special duty code labels: `src/data/sdc.json`.

## Rules the owner gave (don't change without asking)
- RNCY: aircraft only (sims don't count). 1 T/O + 1 LDG per 45 days, 3 + 3 per 90 days. `recency()` in `lib/stats.ts`.
- 900 hour limit per 365 days counts in-seat time = **stick** (augmenting sectors give partial stick). Block is the logbook total.
- No 28-day limit card: not relevant at EK (60-75 h per calendar month).
- "Flights with someone" and "visits" count **trips** (leave DXB to back at DXB), not sectors. `lib/trips.ts`.
  Air returns, ground returns (ICN-ICN) and shuttles (SYD-CHC-SYD) are part of one trip.
- Crew seats: each crew member has `pos` op/aug. You flew with whoever shares your pos on that sector.
  Old EK flights have no seats: my seat is inferred (stick < block = augmenting), others count as all crew
  until the owner sets Op/Aug on the flight screen.
- Ratings: half stars, hidden unless the Ratings switch in the Pilots filter panel is on (off by default). When off, pilot note
  previews are hidden in lists too (`lib/privacy.ts`).
- Crew complement (`crewType()`): 4+ pilots = ULR, 3 = 3 pilot, 2 = turnaround (out and back, under 6 h on the ground)
  or layover. Shown as a pill on the flight list and as filters.
- All times 24 hour: use `TimeInput` (a scrolling hour/minute clock in a sheet, with Now = current UTC), never
  `<input type=time>` (iPhone shows AM/PM).
- Pilot nationality: ISO code in `pilot.nat`, picked from `data/countries.json` (`lib/countries.ts`), shown as flag + name. Pilot sorts include Nationality and Staff no.
- Pilots can be added without flying together (Pilots > Add). Instructor titles: TRI TRE SFI SFE LTC STC (`gradeLabel()` maps EK codes).
- Reg field starts as A6E.
- Flight search: every word must match. `ek7`/`7` = exact flight number, a known 3-letter airport = exact from/to.
- No zoom (pinch or double tap).
- Destination rating: half stars on the place doc (`rating`). Flight number rating: green/amber/red in
  `places/{outstation}.flights[flightNo]` (`lib/fltRating.ts`), outbound sectors from base only (no return sectors),
  shown via `FltNo` wherever a flight number appears.
- The owner logs every flight by hand in the app. EK imports are the backup path and must merge, not duplicate
  (same id format, plus a +-1 day twin match for manual flights in `importer.ts`).

## Seniority list
The crew portal "Seniority List" PDF imports through the same Import button (`parseSeniority()` in `lib/rosterPdf.ts`).
777 and 350 fleets are skipped (owner's choice). New pilots are added with rank, fleet and joining date; existing
pilots only get rank/fleet/doj updated, never their name, notes or ratings. Pilot search ignores the CA/FO filter.

## Monthly roster
The owner imports the EK "My Roster" PDF directly (More > Import). `lib/rosterPdf.ts` reads it with pdf.js,
converts local times to UTC with `data/airportTz.json` (add missing EK airports there), and replaces the plan
for the PDF's date range. Fallback if a PDF ever fails: Claude makes a `roster-YYYY-MM.json` in this format:
```json
{ "app": "ek-logbook-roster", "month": "2026-12",
  "flights": [ { "date": "2026-12-03", "flt": "412", "from": "DXB", "to": "SYD", "std": "02:15", "sta": "16:00", "block": 825, "type": "388" } ] }
```
Times UTC, block in minutes, date = UTC departure date (EK's own convention: EK231 leaving DXB 02:22 local on the 7th is dated the 6th).
The EK roster PDF already has local dep/arr and block, so just convert local to UTC (mind DST). Save files in `rosters/` (gitignored). Re-importing a month replaces that month's plan.
Planned flights show at the top of Flights with "Log"; Home shows month block actual / planned.

## Design system (owner approved, refs: Alpha Progression, Spotify, Revolut: clean, practical, functional)
- Native iOS dark. Tokens only (`styles.css` :root + `lib/themes.ts`). No borders on cards, no gradients, no new colours.
- System font, tabular numbers. One icon set: lucide-preact. Never text glyphs as icons.
- Build screens from `Page` (large title, accent text actions top right), `Sect`, `Group`, `Row` in `components/ui.tsx`.
- Accent colour only for tappable things. Edit screens: grouped rows, Save top right, switches and Op/Aug segmented controls.
- Labels and numbers only, no explanatory text.

## Customisation built in
- Themes: tokens in `src/lib/themes.ts`, custom themes made in-app (More > Theme > Make your own).
- Home cards and flight list fields: registry in `src/lib/config.ts`, chosen in More > Layout.
  New cards added to `HOME_CARDS` appear automatically for existing users.

## Roadmap agreed with the owner
1. Done: Home rework, trips, roster, quick logging, seats, RNCY, 900 limit, redesign.
2. Done: Places tab (`places` collection, doc id = IATA). Layover fields from `PLACE_FIELDS`, briefing template
   from `BRIEF_FACTS` + `BRIEFING` in `lib/config.ts`, modelled on the owner's own Notion notes (LHR example):
   Facts (Cat A/B/C, ICAO, elevation, MSA, best approach, gates, brake cooling, RETI/RETO, handling + freq, company
   call) as tiles, then sections with typed sub-fields: `rt` = radio call (highlighted), `table` = "left: right" lines
   (MROT per runway, max shortcut per SID). Brief page `#/brief/CODE` (arrival order) or `#/brief/CODE/dep`
   (departure order, `BRIEF_ORDER`) shows only filled fields. Places search also searches inside every note.
   All content is typed by the owner (Lido, charts, own notes); one-off prefills are delivered as restore files.
   On the Brief page, long-press any tile or line opens `EditSheet` (edit, Clear, Cancel); `longPress()` in ui.tsx.
   The owner can add own fields per section (airport page "Add field", or More > Briefing template) and switch
   built-in fields off: `settings.briefExtra` / `briefHidden`, merged by `briefTemplate()`. Always render the
   briefing through `briefTemplate(settings)`, never `BRIEFING` directly. Removing a field hides it; notes are kept.
   City names in `data/airportNames.json`, coordinates + country in `data/airportGeo.json` (add new EK airports to
   airportTz, airportNames and airportGeo). Places > Map (`#/map`): offline world map (d3-geo + world-atlas land-110m),
   flat Miller projection with country borders (countries-110m, no Antarctica), same-size dots (owner), countries list.
   "Also been to" = `settings.visitedExtra` (airports outside the logbook, e.g. Air Arabia from SHJ), map only.
   The owner's Air Arabia list is added by settings migration v3 (`store.ts`) if visitedExtra is empty.
   Map airport lookup (`lib/airports.ts`): built-in airportGeo first, then `data/worldAirports.json` (~5,200 airports
   with scheduled service, OurAirports, public domain), lazy loaded and precached. IATA or ICAO accepted; ICAO is
   stored as IATA when the airport has one (HSPN -> PZU).
   No ratings and no previous-airline layer on the map (owner).
   Generic facts per airport (`data/airportFacts.json`, OurAirports: ICAO, region with short country names (USA, UK,
   UAE), elevation, paved runways as "09L/27R: 3,901 x 50 m") via `briefDefaults()` in `lib/airports.ts`: shown in
   grey (`.generic`) wherever the owner's own field is empty, never written to Firestore; typing or confirming a value
   makes it the owner's (white). Some elevations are stale (KLAX 125' vs 128' on Lido): Lido wins.
   Sheets (`EditSheet`, the clock) render in a portal on document.body: inside a <label> row they re-triggered.
   Training moved under More.
3. Done: expiry tracker (`expiries` collection, `lib/expiry.ts`, More > Expiries, Home card). Fixed date or last done +
   months; last done can follow the latest EBT/LPC sim or line check from the training record. Amber inside the
   reminder window (default 60 days), red within 14 days or expired. No push notifications (would need a server).

## Commands
- `npm test` unit tests (synthetic data only).
- `npm run build` type check + production build.
- E2E with real sync and offline: start `npm run emulators`, then
  `VITE_EMULATOR=1 npx vite build --outDir dist-emu && npx vite preview --outDir dist-emu --port 4173`,
  then `node tests/e2e/run.mjs <flights.xlsx> <training.xlsx> <shotdir>`.

## Privacy
This repo is public. Never commit real exports, backups, names or screenshots with real data.
The Firebase web config in `src/firebaseConfig.ts` is public by design; `firestore.rules` protects the data.

- Copy rule from the owner: labels only, no explanatory sentences or derived numbers they didn't ask for.
