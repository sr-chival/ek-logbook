import { useEffect, useState } from 'preact/hooks';
import { useRegisterSW } from 'virtual:pwa-register/preact';

// New versions install in the background and take over by themselves (skipWaiting in vite.config.ts), so an
// update can never get stuck on iOS. When one has taken over, this offers a reload; otherwise the next app open
// uses it. It never reloads on its own, so nothing being typed is lost.
export function UpdateBanner() {
  const [ready, setReady] = useState(false);
  useRegisterSW({
    onRegisteredSW(_url, reg) {
      if (!reg) return;
      setInterval(() => reg.update(), 60 * 60 * 1000);
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update(); });
    },
  });
  useEffect(() => {
    const had = !!navigator.serviceWorker?.controller;
    const h = () => { if (had) setReady(true); };
    navigator.serviceWorker?.addEventListener('controllerchange', h);
    return () => navigator.serviceWorker?.removeEventListener('controllerchange', h);
  }, []);
  if (!ready) return null;
  return <button class="update" onClick={() => location.reload()}>New version ready. Tap to update</button>;
}
