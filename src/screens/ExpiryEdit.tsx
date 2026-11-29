import { useState } from 'preact/hooks';
import { Check } from 'lucide-preact';
import { useStore, patch, remove } from '../lib/store';
import { expiryOf, leftText } from '../lib/expiry';
import { Page, Empty, go, toast, Group, Row, Sect, day } from '../components/ui';
import type { Expiry } from '../lib/types';

export function ExpiryEdit(p: { id: string }) {
  const s = useStore();
  const isNew = p.id === 'new';
  const x = isNew ? null : s.expiries[p.id];
  const [v, setV] = useState(() => ({
    name: x?.name || '', mode: x?.months && !x?.expires ? 'last' : 'fixed', expires: x?.expires || '', last: x?.last || '',
    months: x?.months ? String(x.months) : '', link: x?.link || '', warn: String(x?.warn ?? 60), note: x?.note || '',
  }));
  if (!isNew && !x) return <Page title="Expiry" back="#/expiries"><Empty>Not found</Empty></Page>;
  const val = (k: string) => (e: Event) => setV({ ...v, [k]: (e.target as HTMLInputElement).value });
  const draft: Expiry = {
    id: p.id, name: v.name, expires: v.mode === 'fixed' ? v.expires : '', last: v.mode === 'last' ? v.last : '',
    months: v.mode === 'last' ? +v.months || 0 : 0, link: v.mode === 'last' ? (v.link as Expiry['link']) : '', warn: +v.warn || 60,
  };
  const e = expiryOf(draft, Object.values(s.sims), Object.values(s.events));
  const save = () => {
    if (!v.name.trim()) return toast('Name needed');
    const id = isNew ? 'e_' + Date.now().toString(36) : p.id;
    patch('expiries', id, { ...draft, id, name: v.name.trim(), note: v.note });
    go('#/expiries', true);
  };
  const tick = (on: boolean) => (on ? <Check size={20} class="acc" /> : null);
  return (
    <Page title={isNew ? 'Add expiry' : v.name || 'Expiry'} sub={e.date ? `${day(e.date)} · ${leftText(e.left)}` : undefined} back="#/expiries"
      actions={<button class="tbtn bold" onClick={save}>Save</button>}>
      <Group>
        <label class="row"><span class="k">Name</span><input class="v" style={{ width: '60%' }} value={v.name} onInput={val('name')} placeholder="Medical" /></label>
      </Group>
      <Sect title="Expiry" />
      <Group>
        <Row k="Fixed date" onClick={() => setV({ ...v, mode: 'fixed' })} right={tick(v.mode === 'fixed')} />
        <Row k="Last done plus months" onClick={() => setV({ ...v, mode: 'last' })} right={tick(v.mode === 'last')} />
      </Group>
      {v.mode === 'fixed' ? <Group>
        <label class="row"><span class="k">Expires</span><input class="v" type="date" value={v.expires} onInput={val('expires')} /></label>
      </Group> : <>
        <Group>
          <label class="row"><span class="k">Valid for (months)</span><input class="v" value={v.months} onInput={val('months')} inputMode="numeric" placeholder="12" /></label>
          <label class="row"><span class="k">Last done</span><input class="v" type="date" value={v.last} onInput={val('last')} /></label>
        </Group>
        <Sect title="Take last done from" />
        <Group>
          {[['', 'Only the date above'], ['ebt', 'Latest EBT / LPC sim'], ['linecheck', 'Latest line check']].map(([k, l]) =>
            <Row key={k} k={l} onClick={() => setV({ ...v, link: k })} right={tick(v.link === k)} />)}
        </Group>
        {e.last ? <div class="lbl" style={{ margin: '0 16px' }}>Last done {day(e.last)}</div> : null}
      </>}
      <Sect title="Remind" />
      <Group>
        <label class="row"><span class="k">Days before</span><input class="v" value={v.warn} onInput={val('warn')} inputMode="numeric" /></label>
      </Group>
      <Sect title="Notes" />
      <textarea rows={3} value={v.note} onInput={val('note')} placeholder="Notes" />
      {isNew ? null : <div style={{ marginTop: '24px' }}><Group><Row k="Delete" danger onClick={() => { if (confirm('Delete this expiry?')) { remove('expiries', p.id); go('#/expiries', true); } }} /></Group></div>}
    </Page>
  );
}
