// Manual "Sync and update": reconnect Firestore so pending changes go up and new ones come down, then fetch the
// latest app version and switch to it. iOS home screen apps sometimes miss the automatic update check.
import { disableNetwork, enableNetwork, waitForPendingWrites } from 'firebase/firestore';
import { db } from './firebase';
import { markSynced } from './store';

export async function syncNow(): Promise<boolean> {
  if (!db || !navigator.onLine) return false;
  await disableNetwork(db);
  await enableNetwork(db);
  // resolves once everything written on this device is on the server
  const done = await Promise.race([waitForPendingWrites(db).then(() => true), new Promise<boolean>(r => setTimeout(() => r(false), 8000))]);
  if (done) markSynced();
  return done;
}

/** Returns 'updating' (page will reload), 'latest', or 'offline'. */
export async function updateApp(): Promise<'updating' | 'latest' | 'offline'> {
  if (!navigator.onLine) return 'offline';
  const reg = await navigator.serviceWorker?.getRegistration();
  if (!reg) { location.reload(); return 'updating'; }
  let found = false;
  reg.addEventListener('updatefound', () => { found = true; }, { once: true });
  await reg.update().catch(() => {});
  // a new version may still be installing (the whole app is downloaded for offline use): wait for it
  for (let i = 0; i < 60 && (reg.installing || (found && !reg.waiting && !navigator.serviceWorker.controller)); i++) await new Promise(r => setTimeout(r, 250));
  const waiting = reg.waiting;
  if (!waiting && reg.active && navigator.serviceWorker.controller && reg.active !== navigator.serviceWorker.controller) { location.reload(); return 'updating'; }
  if (!waiting) {
    // installed and already active (nothing was holding the old one): just reload into it
    if (found) { location.reload(); return 'updating'; }
    return 'latest';
  }
  navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
  waiting.postMessage({ type: 'SKIP_WAITING' });
  setTimeout(() => location.reload(), 4000);
  return 'updating';
}
