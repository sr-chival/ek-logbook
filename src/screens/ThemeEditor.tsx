import { useEffect, useState } from 'preact/hooks';
import { useStore, saveSettings } from '../lib/store';
import { BUILTIN, TOKENS, themeVars, applyTheme } from '../lib/themes';
import { Page, go, Sect, Group, Row } from '../components/ui';

// Most themes only need the accent; the rest is there for full control.
const MAIN = ['acc', 'bg', 'card', 'text'];

export function ThemeEditor(p: { id: string }) {
  const s = useStore();
  const existing = s.settings.customThemes.find(t => t.id === p.id);
  const [name, setName] = useState(existing?.name || 'My theme');
  const [vars, setVars] = useState<Record<string, string>>(() => ({ ...themeVars(s.settings, existing?.id || s.settings.theme) }));
  const [more, setMore] = useState(false);
  useEffect(() => { applyTheme(vars); }, [vars]);
  useEffect(() => () => applyTheme(themeVars(s.settings)), []);

  const save = () => {
    const id = existing?.id || 'c_' + Date.now().toString(36);
    saveSettings({ customThemes: s.settings.customThemes.filter(t => t.id !== id).concat({ id, name: name.trim() || 'My theme', vars: { ...vars, acc2: vars.acc } }), theme: id });
    go('#/more', true);
  };
  const del = () => {
    if (!confirm('Delete this theme?')) return;
    saveSettings({ customThemes: s.settings.customThemes.filter(t => t.id !== p.id), ...(s.settings.theme === p.id ? { theme: 'night' } : {}) });
    go('#/more', true);
  };
  const colorRow = (k: string) => (
    <label key={k} class="row"><span class="k">{TOKENS[k]}</span>
      <input type="color" value={vars[k]} onInput={e => setVars({ ...vars, [k]: (e.target as HTMLInputElement).value })}
        style={{ width: '34px', height: '34px', border: 0, borderRadius: '50%', padding: 0, background: 'none' }} /></label>
  );
  return (
    <Page title={existing ? 'Edit theme' : 'New theme'} back="#/more" actions={<button class="tbtn bold" onClick={save}>Save</button>}>
      <Group><label class="row"><span class="k">Name</span><input class="v" style={{ width: '60%' }} value={name} onInput={e => setName((e.target as HTMLInputElement).value)} /></label></Group>
      <Sect title="Start from" />
      <Group>{Object.entries(BUILTIN).map(([k, t]) => <Row key={k} k={t.name} onClick={() => setVars({ ...t.vars })} left={<span class="dot" style={{ background: t.vars.acc, width: '14px', height: '14px' }} />} />)}</Group>
      <Sect title="Colours" right={<button onClick={() => setMore(!more)}>{more ? 'Less' : 'All'}</button>} />
      <Group>{(more ? Object.keys(TOKENS).filter(k => k !== 'acc2') : MAIN).map(colorRow)}</Group>
      {existing ? <div style={{ marginTop: '24px' }}><Group><Row k="Delete theme" danger onClick={del} /></Group></div> : null}
    </Page>
  );
}
