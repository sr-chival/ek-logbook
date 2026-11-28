import { useRegisterSW } from 'virtual:pwa-register/preact';

// When a new version is deployed, the service worker downloads it in the background and this
// banner offers to switch. It never reloads on its own, so nothing you're typing is lost.
export function UpdateBanner() {
  const { needRefresh: [need], updateServiceWorker } = useRegisterSW({
    onRegisteredSW(_url, reg) {
      // check for updates every hour while the app stays open, and whenever it comes back to the foreground
      if (!reg) return;
      setInterval(() => reg.update(), 60 * 60 * 1000);
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update(); });
    },
  });
  if (!need) return null;
  return <button class="update" onClick={() => updateServiceWorker(true)}>New version ready. Tap to update</button>;
}
