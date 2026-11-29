import { useState } from 'preact/hooks';
import { useStore, patch, remove } from '../lib/store';
import { hm, toMin, today } from '../lib/time';
import { Page, Empty, go, toast, Group, Row, Sect } from '../components/ui';
import { GRADES, gradeLabel } from '../lib/config';

export function SimEdit(p: { id: string }) {
  const s = useStore();
  const isNew = p.id === 'new';
  const x = isNew ? null : s.sims[p.id];
  const [v, setV] = useState(() => ({
    date: x?.date || today(), event: x?.event || '', device: x?.device || 'FFS', fleet: x?.fleet || 'A380',
    status: x?.status || '', trainer: x?.trainer?.name || '', trainerId: x?.trainer?.id || '', grade: x?.trainer?.grade || '',
    minutes: x?.minutes != null ? hm(x.minutes) : '',
  }));
  if (!isNew && !x) return <Page title="Sim" back="#/training"><Empty>Not found</Empty></Page>;
  const val = (k: string) => (e: Event) => setV({ ...v, [k]: (e.target as HTMLInputElement).value });
  const save = () => {
    if (!v.date || !v.event) return toast('Date and event needed');
    const tid = v.trainerId.trim() || (v.trainer.trim() ? 'x-' + v.trainer.trim().toLowerCase().replace(/\W+/g, '-') : '');
    const trainer = v.trainer.trim() ? { name: v.trainer.trim(), id: tid, grade: v.grade.trim() } : null;
    const id = isNew ? `m_${v.date}_${Date.now().toString(36)}` : p.id;
    patch('sims', id, {
      date: v.date, event: v.event.trim(), device: v.device, fleet: v.fleet.trim(), status: v.status.trim(), trainer,
      minutes: v.minutes.trim() ? toMin(v.minutes) : null, ...(isNew ? { src: 'manual', rank: s.settings.me?.rank || '' } : {}),
    });
    if (trainer && !s.pilots[trainer.id]) patch('pilots', trainer.id, { id: trainer.id, name: trainer.name, grade: trainer.grade });
    go('#/sim/' + encodeURIComponent(id), true);
  };
  const del = () => { if (confirm('Delete this sim?')) { remove('sims', p.id); go('#/training', true); } };
  return (
    <Page title={isNew ? 'Add sim' : 'Edit sim'} back="#/training" actions={<button class="tbtn bold" onClick={save}>Save</button>}>
      <Group>
        <label class="row"><span class="k">Event</span><input class="v" style={{ width: '60%' }} value={v.event} onInput={val('event')} placeholder="EBT Module 1" /></label>
        <label class="row"><span class="k">Date</span><input class="v" type="date" value={v.date} onInput={val('date')} /></label>
        <div class="row"><span class="k">Device</span>
          <div class="seg"><button class={v.device === 'FFS' ? 'on' : ''} onClick={() => setV({ ...v, device: 'FFS' })}>FFS</button>
            <button class={v.device === 'FBS' ? 'on' : ''} onClick={() => setV({ ...v, device: 'FBS' })}>FBS</button></div></div>
        <label class="row"><span class="k">Fleet</span><input class="v" value={v.fleet} onInput={val('fleet')} /></label>
        <label class="row"><span class="k">Length</span><input class="v" value={v.minutes} onInput={val('minutes')} placeholder={hm(s.settings.simMinutes)} /></label>
        <label class="row"><span class="k">Result</span><input class="v" style={{ width: '60%' }} value={v.status} onInput={val('status')} placeholder="Objectives Achieved" /></label>
      </Group>
      <Sect title="Trainer" />
      <Group>
        <label class="row"><span class="k">Name</span><input class="v" style={{ width: '60%' }} value={v.trainer} onInput={val('trainer')} /></label>
        <label class="row"><span class="k">Staff no.</span><input class="v" value={v.trainerId} onInput={val('trainerId')} inputMode="numeric" /></label>
        <div class="row"><span class="k">Grade</span>
          <select class="rank" value={gradeLabel(v.grade)} onChange={e => setV({ ...v, grade: (e.target as HTMLSelectElement).value })}>
            <option value="">None</option>{GRADES.map(g => <option key={g}>{g}</option>)}</select></div>
      </Group>
      {isNew ? null : <Group><Row k="Delete sim" danger onClick={del} /></Group>}
    </Page>
  );
}
