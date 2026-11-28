import { useState } from 'preact/hooks';
import { useStore, patch, remove } from '../lib/store';
import { hm, toMin } from '../lib/time';
import { Page, Card, Field, Empty, go } from '../components/ui';

export function PriorEdit(p: { id: string }) {
  const s = useStore();
  const isNew = p.id === 'new';
  const x = isNew ? null : s.prior[p.id];
  const [v, setV] = useState(() => ({
    label: x?.label || '', from: x?.from || '', to: x?.to || '', minutes: x?.minutes ? hm(x.minutes) : '',
    type: x?.type || '', role: x?.role || '', landings: x?.landings ? String(x.landings) : '', note: x?.note || '',
  }));
  if (!isNew && !x) return <Page title="Prior experience" back="#/more"><Empty>Not found</Empty></Page>;
  const up = (k: string) => (e: Event) => setV({ ...v, [k]: (e.target as HTMLInputElement).value });
  const save = () => {
    const id = isNew ? 'p_' + Date.now().toString(36) : p.id;
    patch('prior', id, { label: v.label.trim() || 'Prior experience', from: v.from, to: v.to, minutes: toMin(v.minutes), type: v.type.trim(), role: v.role.trim(), landings: +v.landings || 0, note: v.note });
    go('#/more', true);
  };
  return (
    <Page title={isNew ? 'Add prior experience' : v.label} back="#/more">
      <Card>
        <Field label="Name"><input value={v.label} onInput={up('label')} placeholder="Flight school, A320 at previous airline…" /></Field>
        <div class="frow">
          <Field label="Start"><input type="date" value={v.from} onInput={up('from')} /></Field>
          <Field label="End"><input type="date" value={v.to} onInput={up('to')} /></Field>
        </div>
        <div class="frow">
          <Field label="Total hours (h:mm or decimal)"><input value={v.minutes} onInput={up('minutes')} placeholder="1520:30" /></Field>
          <Field label="Landings (optional)"><input value={v.landings} onInput={up('landings')} inputMode="numeric" /></Field>
        </div>
        <div class="frow">
          <Field label="Aircraft type"><input value={v.type} onInput={up('type')} placeholder="A320, C172, Mixed" /></Field>
          <Field label="Role"><input value={v.role} onInput={up('role')} placeholder="FO, Captain, Student" /></Field>
        </div>
        <Field label="Notes"><textarea rows={5} value={v.note} onInput={up('note')} /></Field>
        <div class="btns"><button class="btn pri" onClick={save}>Save</button>
          {isNew ? null : <button class="btn danger" onClick={() => { if (confirm('Delete this period?')) { remove('prior', p.id); go('#/more', true); } }}>Delete</button>}</div>
      </Card>
    </Page>
  );
}
