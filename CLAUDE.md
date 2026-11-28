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
  `registerType: 'prompt'` + `components/UpdateBanner.tsx` shows "New version ready" instead of reloading mid-edit.
- Hosted on GitHub Pages, deployed by `.github/workflows/deploy.yml` on every push to `main`.
  Pages source must be set to "GitHub Actions".

## Data (Firestore, all under `users/{uid}/`)
- `flights`, `sims`, `events` (aircraft checks), `pilots`, `prior`, and `meta/settings`. Shapes in `src/lib/types.ts`.
- Imported fields vs user fields: EK imports (`src/lib/importer.ts`) only write imported fields with
  merge, so notes, tags, stars, ratings and sim lengths are never overwritten. Unchanged records are skipped.
- Flight id = `date_flt_from_to` (+ `_2` for duplicates). Do not change ID formats: it would duplicate data.
- Schema changes: bump `SCHEMA_VERSION` in `src/lib/store.ts` and add a migration in `migrate()`. Never delete user data.
- Writes are fire-and-forget (`patch`, `bulk`): never `await` a Firestore write in UI code, it hangs offline.

## EK exports
- CrewLog "Flight Time Report" xlsx: header row starts with `Flight Date`. Pilot line `FO - NAME #staffno`.
- "Training record" xlsx: header `Event Date`. FFS and fixed base become sims, AIRCRAFT become checks
  (shown on the flight that day), CLASSROOM is skipped on purpose (owner's choice).
- Special duty code labels: `src/data/sdc.json`.

## Customisation built in
- Themes: tokens in `src/lib/themes.ts`, custom themes made in-app (More > Theme > Make your own).
- Home cards and flight list fields: registry in `src/lib/config.ts`, chosen in More > Layout.
  New cards added to `HOME_CARDS` appear automatically for existing users.

## Commands
- `npm test` unit tests (synthetic data only).
- `npm run build` type check + production build.
- E2E with real sync and offline: start `npm run emulators`, then
  `VITE_EMULATOR=1 npx vite build --outDir dist-emu && npx vite preview --outDir dist-emu --port 4173`,
  then `node tests/e2e/run.mjs <flights.xlsx> <training.xlsx> <shotdir>`.

## Privacy
This repo is public. Never commit real exports, backups, names or screenshots with real data.
The Firebase web config in `src/firebaseConfig.ts` is public by design; `firestore.rules` protects the data.
