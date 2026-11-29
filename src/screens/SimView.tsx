import { useStore, patch } from '../lib/store';
import { hm, toMin } from '../lib/time';
import { Page, AutoText, TagInput, Empty, Sect, Group, Row, day } from '../components/ui';
import { gradeLabel } from '../lib/config';

export function SimView(p: { id: string }) {
  const s = useStore();
  const x = s.sims[p.id];
  if (!x) return <Page title="Sim" back="#/training"><Empty>Not found</Empty></Page>;
  return (
    <Page title={x.event} sub={day(x.date)} back="#/training"
      actions={<>
        <button class="tbtn" aria-label="Star" style={{ fontSize: '22px' }} onClick={() => patch('sims', x.id, { star: !x.star })}>{x.star ? '★' : '☆'}</button>
        {x.src === 'manual' ? <a class="tbtn" href={'#/edit-sim/' + encodeURIComponent(x.id)}>Edit</a> : null}
      </>}>
      <div class="cols">
        <div>
          <Sect title="Session" />
          <Group>
            <Row k="Device" v={`${x.device === 'FFS' ? 'Full flight' : x.device === 'FBS' ? 'Fixed base' : x.device} · ${x.fleet}`} />
            {x.status ? <Row k="Result" v={x.status} /> : null}
            {x.trainer ? <Row k="Trainer" s={gradeLabel(x.trainer.grade)} v={x.trainer.name} href={'#/pilot/' + x.trainer.id} /> : null}
            <label class="row"><span class="k">Length</span>
              <input class="v" key={x.id} defaultValue={x.minutes != null ? hm(x.minutes) : ''} placeholder={hm(s.settings.simMinutes)} inputMode="numeric"
                onBlur={e => { const t = (e.target as HTMLInputElement).value.trim(); patch('sims', x.id, { minutes: t ? toMin(t) : null }); }} /></label>
          </Group>
        </div>
        <div>
          <Sect title="Notes" />
          <AutoText key={x.id} value={x.note} onSave={v => patch('sims', x.id, { note: v })} rows={8} placeholder="Notes" />
          <Sect title="Tags" />
          <TagInput key={x.id} value={x.tags} onSave={v => patch('sims', x.id, { tags: v })} placeholder="engine failure, RTO" />
        </div>
      </div>
    </Page>
  );
}
