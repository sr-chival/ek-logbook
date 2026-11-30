import { useState } from 'preact/hooks';
import { useStore, patch, remove } from '../lib/store';
import { Check } from 'lucide-preact';
import { Page, Empty, go, toast, Group, Row, Sect } from '../components/ui';
import { GRADES, gradeLabel } from '../lib/config';
import { countryList, countryName, countryCode } from '../lib/countries';

/** Add a pilot you haven't flown with, or fix a pilot's details. */
export function PilotEdit(p: { id: string }) {
  const s = useStore();
  const isNew = p.id === 'new';
  const x = isNew ? null : s.pilots[p.id];
  const [v, setV] = useState({ name: x?.name || '', id: isNew || p.id.startsWith('x-') ? '' : p.id, rank: x?.rank || 'CA', grade: gradeLabel(x?.grade), nat: countryName(x?.nat) });
  if (!isNew && !x) return <Page title="Pilot" back="#/pilots"><Empty>Not found</Empty></Page>;
  const val = (k: string) => (e: Event) => setV({ ...v, [k]: (e.target as HTMLInputElement).value });
  const flown = !isNew && Object.values(s.flights).some(f => (f.crew || []).some(c => c.id === p.id));
  const save = () => {
    const name = v.name.trim();
    if (!name) return toast('Name needed');
    const nat = countryCode(v.nat);
    if (v.nat.trim() && !nat) return toast('Nationality not found');
    if (isNew) {
      const id = v.id.trim() || 'x-' + name.toLowerCase().replace(/\W+/g, '-');
      if (s.pilots[id]) return toast('Already in your list');
      patch('pilots', id, { id, name, rank: v.rank, grade: v.grade.trim(), nat });
      go('#/pilot/' + id, true);
    } else {
      patch('pilots', p.id, { name, rank: v.rank, grade: v.grade.trim(), nat });
      go('#/pilot/' + p.id, true);
    }
  };
  const W = { width: '60%' };
  return (
    <Page title={isNew ? 'Add pilot' : 'Edit pilot'} back="#/pilots" actions={<button class="tbtn bold" onClick={save}>Save</button>}>
      <Group>
        <label class="row"><span class="k">Name</span><input class="v" style={W} value={v.name} onInput={val('name')} placeholder="First Last" /></label>
        <label class="row"><span class="k">Staff no.</span>{isNew ? <input class="v" value={v.id} onInput={val('id')} inputMode="numeric" /> : <span class="v">{v.id}</span>}</label>
        <label class="row"><span class="k">Nationality</span>
          <input class="v" style={{ width: '60%' }} list="countries" value={v.nat} onInput={val('nat')} placeholder="Add" /></label>
        <datalist id="countries">{countryList.map(([c, n]) => <option key={c} value={n} />)}</datalist>
        <div class="row"><span class="k">Rank</span>
          <div class="seg">{['CA', 'FO', 'SFO'].map(r => <button key={r} class={v.rank === r ? 'on' : ''} onClick={() => setV({ ...v, rank: r })}>{r}</button>)}</div></div>
      </Group>
      <Sect title="Instructor" />
      <Group>
        <Row k="None" onClick={() => setV({ ...v, grade: '' })} right={!v.grade ? <Check size={20} class="acc" /> : null} />
        {GRADES.map(g => <Row key={g} k={g} onClick={() => setV({ ...v, grade: g })} right={gradeLabel(v.grade) === g ? <Check size={20} class="acc" /> : null} />)}
      </Group>
      {!isNew && !flown ? <div style={{ marginTop: '24px' }}><Group><Row k="Delete pilot" danger onClick={() => { if (confirm('Delete this pilot?')) { remove('pilots', p.id); go('#/pilots', true); } }} /></Group></div> : null}
    </Page>
  );
}
