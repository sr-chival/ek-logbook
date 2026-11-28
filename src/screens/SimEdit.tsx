import { useState } from 'preact/hooks';
import { useStore, patch, remove } from '../lib/store';
import { hm, toMin, today } from '../lib/time';
import { Page, Card, Field, Empty, go, toast } from '../components/ui';

export function SimEdit(p: { id: string }) {
  const s = useStore();
  const isNew = p.id === 'new';
  const x = isNew ? null : s.sims[p.id];
  const [v, setV] = useState(() => ({
    date: x?.date || today(), event: x?.event || '', device: x?.device || 'FFS', fleet: x?.fleet || 'A380',
    status: x?.status || '', trainer: x?.trainer ? `${x.trainer.name}, ${x.trainer.id}, ${x.trainer.grade}` : '',
    minutes: x?.minutes != null ? hm(x.minutes) : '',
  }));
  if (!isNew && !x) return <Page title="Edit sim" back="#/training"><Empty>Not found</Empty></Page>;
  const up = (k: string) => (e: Event) => setV({ ...v, [k]: (e.target as HTMLInputElement).value });
  const save = () => {
    if (!v.date || !v.event) return toast('Date and event are required');
    const [name, tid, grade] = v.trainer.split(',').map(t => t.trim());
    const trainer = name ? { name, id: tid || 'x-' + name.toLowerCase().replace(/\W+/g, '-'), grade: grade || '' } : null;
    const id = isNew ? `m_${v.date}_${Date.now().toString(36)}` : p.id;
    patch('sims', id, {
      date: v.date, event: v.event.trim(), device: v.device, fleet: v.fleet.trim(), status: v.status.trim(), trainer,
      minutes: v.minutes.trim() ? toMin(v.minutes) : null, ...(isNew ? { src: 'manual', rank: s.settings.me?.rank || '' } : {}),
    });
    if (trainer && !s.pilots[trainer.id]) patch('pilots', trainer.id, { id: trainer.id, name: trainer.name, grade: trainer.grade });
    go('#/sim/' + encodeURIComponent(id), true);
  };
  const del = () => { if (confirm('Delete this sim session and its notes?')) { remove('sims', p.id); go('#/training', true); } };
  return (
    <Page title={isNew ? 'Add sim' : 'Edit sim'} back="#/training">
      <Card>
        <div class="frow">
          <Field label="Date"><input type="date" value={v.date} onInput={up('date')} /></Field>
          <Field label="Device"><select value={v.device} onChange={up('device')}><option value="FFS">Full flight sim</option><option value="FBS">Fixed base</option></select></Field>
        </div>
        <Field label="Event"><input value={v.event} onInput={up('event')} placeholder="EBT Module 1 - Session 1" /></Field>
        <div class="frow">
          <Field label="Fleet"><input value={v.fleet} onInput={up('fleet')} /></Field>
          <Field label="Length (h:mm, blank = default)"><input value={v.minutes} onInput={up('minutes')} placeholder={hm(s.settings.simMinutes)} /></Field>
        </div>
        <Field label="Result"><input value={v.status} onInput={up('status')} placeholder="Objectives Achieved" /></Field>
        <Field label="Trainer: Name, staff no, grade"><input value={v.trainer} onInput={up('trainer')} /></Field>
        <div class="btns"><button class="btn pri" onClick={save}>Save</button>{isNew ? null : <button class="btn danger" onClick={del}>Delete</button>}</div>
      </Card>
    </Page>
  );
}
