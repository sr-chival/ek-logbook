import { useEffect, useState } from 'preact/hooks';
import { useStore, saveSettings } from '../lib/store';
import { BUILTIN, TOKENS, themeVars, applyTheme } from '../lib/themes';
import { Page, Card, Field, go } from '../components/ui';

export function ThemeEditor(p: { id: string }) {
  const s = useStore();
  const isNew = p.id === 'new';
  const existing = s.settings.customThemes.find(t => t.id === p.id);
  const [name, setName] = useState(existing?.name || 'My theme');
  const [vars, setVars] = useState<Record<string, string>>(() => ({ ...themeVars(s.settings, existing?.id || s.settings.theme) }));
  // live preview while editing, restore the saved theme when leaving
  useEffect(() => { applyTheme(vars); }, [vars]);
  useEffect(() => () => applyTheme(themeVars(s.settings)), []);

  const save = () => {
    const id = existing?.id || 'c_' + Date.now().toString(36);
    const list = s.settings.customThemes.filter(t => t.id !== id).concat({ id, name: name.trim() || 'My theme', vars });
    saveSettings({ customThemes: list, theme: id });
    go('#/more', true);
  };
  const del = () => {
    if (!confirm('Delete this theme?')) return;
    saveSettings({ customThemes: s.settings.customThemes.filter(t => t.id !== p.id), ...(s.settings.theme === p.id ? { theme: 'night' } : {}) });
    go('#/more', true);
  };
  return (
    <Page title={isNew ? 'New theme' : 'Edit theme'} back="#/more">
      <div class="cols">
        <Card>
          <Field label="Name"><input value={name} onInput={e => setName((e.target as HTMLInputElement).value)} /></Field>
          <Field label="Start from">
            <select onChange={e => setVars({ ...BUILTIN[(e.target as HTMLSelectElement).value].vars })}>
              <option value="">Pick a base…</option>
              {Object.entries(BUILTIN).map(([k, t]) => <option key={k} value={k}>{t.name}</option>)}
            </select>
          </Field>
          <div class="colors">
            {Object.entries(TOKENS).map(([k, label]) => (
              <label key={k} class="color"><input type="color" value={vars[k]} onInput={e => setVars({ ...vars, [k]: (e.target as HTMLInputElement).value })} /><span>{label}</span></label>
            ))}
          </div>
          <div class="btns"><button class="btn pri" onClick={save}>Save and use</button>{existing ? <button class="btn danger" onClick={del}>Delete</button> : null}</div>
        </Card>
        <div>
          <Card title="Preview">
            <div class="grid">
              <div class="stat good"><span class="lbl">Good</span><b>5 / 3</b></div>
              <div class="stat warn"><span class="lbl">Warning</span><b>12 days</b></div>
              <div class="stat bad"><span class="lbl">Bad</span><b>Lapsed</b></div>
            </div>
            <p>Normal text, <span class="muted">secondary text</span>, <a href="#/theme/x" onClick={e => e.preventDefault()}>a link</a>.</p>
            <div class="btns"><button class="btn pri">Accent button</button><button class="btn">Button</button></div>
          </Card>
          <div class="list"><div class="li"><div class="date"><b>15</b><span>NOV</span></div><div class="main"><div class="t">LHR → DXB <span class="dot" /></div><div class="s">EK30 · A6EET · Captain name</div></div><div class="r"><div class="t">6:46</div><div class="s">LDG</div></div></div></div>
        </div>
      </div>
    </Page>
  );
}
