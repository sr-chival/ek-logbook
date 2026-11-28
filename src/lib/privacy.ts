// Ratings are hidden unless revealed with a long press on a pilot title. They hide again
// when the app goes to the background, so showing the app to someone never shows them.
import { useEffect, useRef, useState } from 'preact/hooks';

let shown = false;
const subs = new Set<() => void>();
const emit = () => subs.forEach(f => f());
export const setRatingsShown = (v: boolean) => { shown = v; emit(); };
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && shown) setRatingsShown(false); });

export function useRatingsShown() {
  const [, f] = useState(0);
  useEffect(() => { const l = () => f(n => n + 1); subs.add(l); return () => { subs.delete(l); }; }, []);
  return shown;
}

/** Props to spread on an element: a 0.6 s press toggles ratings. */
export function useLongPress() {
  const t = useRef<number>();
  const start = () => { t.current = window.setTimeout(() => { setRatingsShown(!shown); navigator.vibrate?.(10); }, 600); };
  const stop = () => clearTimeout(t.current);
  return { onTouchStart: start, onTouchEnd: stop, onTouchMove: stop, onMouseDown: start, onMouseUp: stop, onMouseLeave: stop, onContextMenu: (e: Event) => e.preventDefault() };
}

export const starText = (r?: number) => (r ? `${r % 1 ? r.toFixed(1) : r}★` : '');
