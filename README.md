# Logbook

Offline-first pilot logbook that syncs between phone and iPad. Imports the EK CrewLog Flight Time Report
and Training record, and keeps your own notes on flights, sims and pilots.

## One-time Firebase setup
1. https://console.firebase.google.com > Add project > any name > disable Google Analytics > Create.
2. Build > Authentication > Get started > Email/Password > Enable > Save.
3. Build > Firestore Database > Create database > pick a location > Start in production mode > Create.
4. Firestore > Rules tab > paste the contents of `firestore.rules` > Publish.
5. Project settings (gear) > Your apps > Web (`</>`) > register > copy the `firebaseConfig` object
   into `src/firebaseConfig.ts`.

## GitHub Pages
Repo Settings > Pages > Source: GitHub Actions. Every push to `main` deploys.

See `CLAUDE.md` for architecture and how to test.
