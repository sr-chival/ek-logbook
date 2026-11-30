// Changes to the briefing template (my own fields, switched-off built-in fields). Stored in settings, so every
// airport and every device gets the same template. Removing a field only hides it: notes typed in it are kept.
import { state, saveSettings } from './store';

const list = (sec: string) => state.settings.briefExtra?.[sec] || [];

export function addBriefField(sec: string, label: string) {
  if (!label.trim()) return;
  const key = 'x_' + sec + '_' + Date.now().toString(36);
  saveSettings({ briefExtra: { [sec]: [...list(sec), { key, label: label.trim() }] } } as any);
}
export function renameBriefField(sec: string, key: string, label: string) {
  if (!label.trim()) return removeBriefField(sec, key);
  saveSettings({ briefExtra: { [sec]: list(sec).map(f => (f.key === key ? { ...f, label: label.trim() } : f)) } } as any);
}
export function removeBriefField(sec: string, key: string) {
  saveSettings({ briefExtra: { [sec]: list(sec).filter(f => f.key !== key) } } as any);
}
export function setBuiltinShown(key: string, shown: boolean) {
  const h = new Set(state.settings.briefHidden || []);
  if (shown) h.delete(key); else h.add(key);
  saveSettings({ briefHidden: [...h] });
}
