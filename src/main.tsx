import { render } from 'preact';
import { App } from './app';
import './styles.css';

// ask the browser not to evict the offline copy under storage pressure
navigator.storage?.persist?.();

render(<App />, document.getElementById('app')!);
