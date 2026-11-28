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

export const BUILTIN: Record<string, { name: string; vars: Record<string, string> }> = {
  night: { name: 'Night', vars: { bg: '#0b1220', card: '#131c2e', card2: '#1a2540', line: '#24324f', text: '#e8edf6', mute: '#8a97b2', acc: '#d9b45a', onacc: '#1a1406', acc2: '#5aa9d9', good: '#4fc28a', warn: '#e5a13b', bad: '#e5574f' } },
  cockpit: { name: 'Cockpit', vars: { bg: '#000000', card: '#0c0f0c', card2: '#141a14', line: '#1f2a1f', text: '#e9f5e9', mute: '#7f9a7f', acc: '#2fe07a', onacc: '#001a08', acc2: '#1fd3e0', good: '#2fe07a', warn: '#f5b21f', bad: '#ff4d4d' } },
  red: { name: 'Red', vars: { bg: '#faf7f5', card: '#ffffff', card2: '#f3ecea', line: '#e6dcd9', text: '#1c1c1c', mute: '#7a706d', acc: '#c8102e', onacc: '#ffffff', acc2: '#a8894b', good: '#2e7d4f', warn: '#b07a12', bad: '#c8102e' } },
  desert: { name: 'Desert', vars: { bg: '#f4ece0', card: '#fffaf2', card2: '#efe3d1', line: '#e0d0b8', text: '#2f2418', mute: '#8a7660', acc: '#b5642c', onacc: '#ffffff', acc2: '#2c7a8a', good: '#3c8a55', warn: '#c27a12', bad: '#b8352c' } },
  paper: { name: 'Paper', vars: { bg: '#f6f3ea', card: '#fffdf7', card2: '#eef0e6', line: '#d9dccb', text: '#1d2b22', mute: '#6b7a6f', acc: '#1f5a3d', onacc: '#ffffff', acc2: '#8a2c2c', good: '#2e7d4f', warn: '#b07a12', bad: '#a8302a' } },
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
