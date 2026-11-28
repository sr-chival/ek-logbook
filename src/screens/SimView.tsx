import { useStore, patch } from '../lib/store';
import { hm, fmtDate, toMin } from '../lib/time';
import { simMinutes } from '../lib/stats';
import { Page, Card, AutoText, TagInput, Empty, Field } from '../components/ui';

export function SimView(p: { id: string }) {
  const s = useStore();
  const x = s.sims[p.id];
  if (!x) return <Page title="Sim" back="#/training"><Empty>Not found</Empty></Page>;
  return (
    <Page title={x.event} back="#/training"
      actions={<button class="iconbtn star" aria-label="Star" onClick={() => patch('sims', x.id, { star: !x.star })}>{x.star ? '★' : '☆'}</button>}>
      <div class="cols">
        <div>
          <Card>
            <dl class="kv">
              <dt>Date</dt><dd>{fmtDate(x.date)}</dd>
              <dt>Device</dt><dd>{x.device === 'FFS' ? 'Full flight sim' : x.device === 'FBS' ? 'Fixed base' : x.device} · {x.fleet}</dd>
              {x.category ? <><dt>Category</dt><dd>{x.category}</dd></> : null}
              {x.footprint ? <><dt>Programme</dt><dd>{x.footprint}</dd></> : null}
              {x.status ? <><dt>Result</dt><dd>{x.status}</dd></> : null}
              {x.trainer ? <><dt>Trainer</dt><dd><a href={'#/pilot/' + x.trainer.id}>{x.trainer.name}</a>{x.trainer.grade ? ` · ${x.trainer.grade}` : ''}</dd></> : null}
            </dl>
          </Card>
          <Card title="Session length">
            <Field label={`Hours (blank = default ${hm(s.settings.simMinutes)})`}>
              <input key={x.id} defaultValue={x.minutes != null ? hm(x.minutes) : ''} placeholder={hm(s.settings.simMinutes)}
                onBlur={e => { const t = (e.target as HTMLInputElement).value.trim(); patch('sims', x.id, { minutes: t ? toMin(t) : null }); }} />
            </Field>
            <div class="lbl">Counted as {hm(simMinutes(x, s.settings))}</div>
          </Card>
        </div>
        <div>
          <Card title="Notes">
            <AutoText key={x.id} value={x.note} onSave={v => patch('sims', x.id, { note: v })} rows={8} placeholder="Scenarios, failures, debrief points, what to practise…" />
            <Field label="Tags"><TagInput key={x.id} value={x.tags} onSave={v => patch('sims', x.id, { tags: v })} placeholder="engine failure, RTO, go-around" /></Field>
            {x.src === 'manual' ? <a class="btn sm" href={'#/edit-sim/' + encodeURIComponent(x.id)}>Edit sim</a> : null}
          </Card>
        </div>
      </div>
    </Page>
  );
}
