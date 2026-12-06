import { useEffect, useState } from 'preact/hooks';
import { loadFacts, briefDefaults } from '../lib/airports';
import { useStore, patch } from '../lib/store';
import { briefTemplate, BRIEF_ORDER, type BriefField } from '../lib/config';
import { lightMap, fltKey } from '../lib/fltRating';
import { Page, Sect, Group, Empty, FltNo, day, go, longPress, EditSheet } from '../components/ui';
import { cityOf } from './Places';
import { starText } from '../lib/privacy';

function Value(p: { field: BriefField; text: string }) {
  const [, , type] = p.field;
  if (type === 'rt') return <div class="rt">{p.text}</div>;
  if (type === 'table') {
    const rows = p.text.split('\n').map(l => l.trim()).filter(Boolean).map(l => { const i = l.indexOf(':'); return i > 0 ? [l.slice(0, i).trim(), l.slice(i + 1).trim()] : ['', l]; });
    return <table class="btable"><tbody>{rows.map((r, i) => <tr key={i}><th>{r[0]}</th><td>{r[1]}</td></tr>)}</tbody></table>;
  }
  return <div class="btext">{p.text}</div>;
}

/**
 * Read-only destination briefing: only what's filled in. Arg "LHR" or "LHR/dep".
 * Arriving puts Arrival first, departing puts Departure first (BRIEF_ORDER in lib/config.ts).
 */
export function Brief(p: { code: string }) {
  const s = useStore();
  const [c, m] = p.code.split('/');
  const code = c.toUpperCase();
  const base = s.settings.base || 'DXB';
  const today = new Date().toISOString().slice(0, 10);
  const nextArr = Object.values(s.roster).filter(r => r.to === code && r.date >= today).sort((a, b) => a.date.localeCompare(b.date))[0];
  const nextDep = Object.values(s.roster).filter(r => r.from === code && r.to === base && r.date >= today).sort((a, b) => a.date.localeCompare(b.date))[0];
  const mode: 'arr' | 'dep' = m === 'dep' ? 'dep' : 'arr';
  const next = mode === 'dep' ? nextDep : nextArr;
  const pl = s.places[code];
  const [def, setDef] = useState<Record<string, string>>({});
  useEffect(() => { loadFacts().then(() => setDef(briefDefaults(code))); }, [code]);
  // my own entries win; generic facts fill the gaps
  const own = Object.fromEntries(Object.entries(pl?.briefing || {}).filter(([, v]) => v && v.trim())) as Record<string, string>;
  const b: Record<string, string> = { ...def, ...own };
  const { facts: BRIEF_FACTS, sections: BRIEFING } = briefTemplate(s.settings);
  const has = (k: string) => !!b[k]?.trim();
  const facts = BRIEF_FACTS.filter(([k]) => has(k));
  const sections = BRIEF_ORDER[mode].map(k => BRIEFING.find(x => x.key === k)!).filter(Boolean)
    .map(sec => ({ ...sec, items: sec.subs.filter(([k]) => has(k)) })).filter(sec => sec.items.length);
  const hotel = pl?.layover?.hotel?.trim();
  // long press any tile or line to edit or clear it
  const [edit, setEdit] = useState<{ group: 'briefing' | 'layover'; key: string; label: string; type?: string } | null>(null);
  const press = (group: 'briefing' | 'layover', f: BriefField | [string, string]) => longPress(() => setEdit({ group, key: f[0], label: f[1], type: (f as BriefField)[2] }));
  return (
    <Page title={code} back={'#/place/' + code}
      sub={[cityOf(code), pl?.rating ? starText(pl.rating) : ''].filter(Boolean).join(' · ')}
      actions={<a class="tbtn" href={'#/place/' + code}>Edit</a>}>
      <div class="seg" style={{ display: 'flex', marginBottom: '12px' }}>
        <button style={{ flex: 1 }} class={mode === 'arr' ? 'on' : ''} onClick={() => go('#/brief/' + code, true)}>Arrival</button>
        <button style={{ flex: 1 }} class={mode === 'dep' ? 'on' : ''} onClick={() => go('#/brief/' + code + '/dep', true)}>Departure</button>
      </div>
      {next ? <Group><div class="row"><span class="k"><FltNo flt={next.flt} light={lightMap(s.places)[fltKey(next.flt)]} /> · {next.from} → {next.to} · {day(next.date)} · {next.std}z</span></div></Group> : null}
      {facts.length ? <div class="facts">{facts.map(([k, l]) => (
        <div key={k} class="fact pressable" {...press('briefing', [k, l, BRIEF_FACTS.find(x => x[0] === k)![2]] as BriefField)}><div class="lbl">{l}</div>
          <div class={'fv ' + (b[k] === 'Yes' ? 'yes' : b[k] === 'No' ? 'no' : '') + (own[k] ? '' : ' generic')}>{k === 'overview_category' ? 'Cat ' + b[k] : b[k]}</div></div>))}
      </div> : null}
      {!sections.length && !facts.length && !hotel ? <Empty>Nothing written for {code} yet</Empty> : null}
      <div class="cols brief">
        {sections.map(sec => (
          <div key={sec.key}>
            <Sect title={sec.label} />
            <Group>{sec.items.map(f => (
              <div key={f[0]} class="row note-row pressable" {...press('briefing', f)}>
                {sec.subs.length > 1 ? <div class="lab">{f[1]}</div> : null}
                <Value field={f} text={b[f[0]]} />
              </div>))}
            </Group>
          </div>
        ))}
        {hotel && mode === 'arr' ? <div><Sect title="Hotel" /><Group><div class="row note-row pressable" {...press('layover', ['hotel', 'Hotel'])}><div class="btext">{hotel}</div></div></Group></div> : null}
      </div>
      {edit ? <EditSheet always={edit.group === 'briefing' && !own[edit.key]} title={edit.label} value={(edit.group === 'briefing' ? b : pl?.layover || {})[edit.key] || ''}
        options={edit.type === 'yn' ? ['Yes', 'No'] : edit.type === 'abc' ? ['A', 'B', 'C'] : undefined}
        onSave={v => patch('places', code, { id: code, [edit.group]: { [edit.key]: v } })} onClose={() => setEdit(null)} /> : null}
    </Page>
  );
}
