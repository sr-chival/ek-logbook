import type { Settings } from './types';

// Every colour in the app comes from these tokens. Custom themes override any of them.
export const TOKENS: Record<string, string> = {
  bg: 'Background',
  card: 'Cards',
  card2: 'Inner panels',
  line: 'Borders',
  text: 'Text',
  mute: 'Secondary text',
  acc: 'Accent',
  onacc: 'Text on accent',
  acc2: 'Links',
  good: 'Good',
  warn: 'Warning',
  bad: 'Bad',
};

// Built-in themes all follow the same system; they only change the accent (and light/dark).
const DARK = { bg: '#000000', card: '#1c1c1e', card2: '#2c2c2e', line: '#38383a', text: '#ffffff', mute: '#8e8e93', good: '#30d158', warn: '#ff9f0a', bad: '#ff453a', onacc: '#ffffff' };
export const BUILTIN: Record<string, { name: string; vars: Record<string, string> }> = {
  night: { name: 'Blue', vars: { ...DARK, acc: '#0a84ff', acc2: '#0a84ff' } },
  green: { name: 'Green', vars: { ...DARK, acc: '#1ed760', acc2: '#1ed760', onacc: '#000000' } },
  gold: { name: 'Gold', vars: { ...DARK, acc: '#ffcc00', acc2: '#ffcc00', onacc: '#000000' } },
  light: { name: 'Light', vars: { bg: '#f2f2f7', card: '#ffffff', card2: '#e5e5ea', line: '#c6c6c8', text: '#000000', mute: '#8e8e93', acc: '#007aff', acc2: '#007aff', onacc: '#ffffff', good: '#34c759', warn: '#ff9500', bad: '#ff3b30' } },
};

export function themeVars(s: Settings, id = s.theme): Record<string, string> {
  const custom = s.customThemes?.find(t => t.id === id);
  if (custom) return { ...BUILTIN.night.vars, ...custom.vars };
  return (BUILTIN[id] || BUILTIN.night).vars;
}

export function applyTheme(vars: Record<string, string>) {
  const root = document.documentElement;
  for (const [k, v] of Object.entries(vars)) root.style.setProperty('--' + k, v);
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', vars.bg);
  // remember for the next cold start so there is no flash of the wrong theme before data loads
  try { localStorage.setItem('theme-vars', JSON.stringify(vars)); } catch { /* private mode */ }
}
