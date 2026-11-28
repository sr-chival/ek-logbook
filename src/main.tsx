import { render } from 'preact';
import { App } from './app';
import './styles.css';

// ask the browser not to evict the offline copy under storage pressure
navigator.storage?.persist?.();

// no pinch zoom (iOS ignores user-scalable=no in some cases)
document.addEventListener('gesturestart', e => e.preventDefault(), { passive: false } as any);
document.addEventListener('touchmove', e => { if ((e as TouchEvent).touches.length > 1) e.preventDefault(); }, { passive: false });

render(<App />, document.getElementById('app')!);
