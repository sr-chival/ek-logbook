import { useState } from 'preact/hooks';
import { useStore, patch, remove } from '../lib/store';
import { hm, toMin } from '../lib/time';
import { Page, Empty, go, Group, Row, Sect } from '../components/ui';

export function PriorEdit(p: { id: string }) {
  const s = useStore();
  const isNew = p.id === 'new';
  const x = isNew ? null : s.prior[p.id];
  const [v, setV] = useState(() => ({
    label: x?.label || '', from: x?.from || '', to: x?.to || '', minutes: x?.minutes ? hm(x.minutes) : '',
    type: x?.type || '', role: x?.role || '', landings: x?.landings ? String(x.landings) : '', note: x?.note || '',
  }));
  if (!isNew && !x) return <Page title="Prior experience" back="#/more"><Empty>Not found</Empty></Page>;
  const val = (k: string) => (e: Event) => setV({ ...v, [k]: (e.target as HTMLInputElement).value });
  const save = () => {
    const id = isNew ? 'p_' + Date.now().toString(36) : p.id;
    patch('prior', id, { label: v.label.trim() || 'Prior experience', from: v.from, to: v.to, minutes: toMin(v.minutes), type: v.type.trim(), role: v.role.trim(), landings: +v.landings || 0, note: v.note });
    go('#/more', true);
  };
  const W = { width: '60%' };
  return (
    <Page title={isNew ? 'Prior experience' : v.label || 'Prior experience'} back="#/more" actions={<button class="tbtn bold" onClick={save}>Save</button>}>
      <Group>
        <label class="row"><span class="k">Name</span><input class="v" style={W} value={v.label} onInput={val('label')} placeholder="Flight school" /></label>
        <label class="row"><span class="k">Hours</span><input class="v" value={v.minutes} onInput={val('minutes')} placeholder="0:00" /></label>
        <label class="row"><span class="k">Landings</span><input class="v" value={v.landings} onInput={val('landings')} inputMode="numeric" placeholder="0" /></label>
        <label class="row"><span class="k">Type</span><input class="v" style={W} value={v.type} onInput={val('type')} placeholder="A320" /></label>
        <label class="row"><span class="k">Role</span><input class="v" style={W} value={v.role} onInput={val('role')} placeholder="FO" /></label>
        <label class="row"><span class="k">Start</span><input class="v" type="date" value={v.from} onInput={val('from')} /></label>
        <label class="row"><span class="k">End</span><input class="v" type="date" value={v.to} onInput={val('to')} /></label>
      </Group>
      <Sect title="Notes" />
      <textarea rows={5} value={v.note} onInput={val('note')} placeholder="Notes" />
      {isNew ? null : <div style={{ marginTop: '24px' }}><Group><Row k="Delete" danger onClick={() => { if (confirm('Delete this period?')) { remove('prior', p.id); go('#/more', true); } }} /></Group></div>}
    </Page>
  );
}
