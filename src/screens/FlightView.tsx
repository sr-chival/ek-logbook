import { useStore, patch } from '../lib/store';
import { hm, fmtDate } from '../lib/time';
import { others, typeName } from '../lib/stats';
import { myPos } from '../lib/trips';
import type { CrewMember } from '../lib/types';
import { Page, Card, AutoText, TagInput, Empty, Field } from '../components/ui';
import SDC from '../data/sdc.json';

const sdc = SDC as Record<string, string>;

export function FlightView(p: { id: string }) {
  const s = useStore();
  const f = s.flights[p.id];
  if (!f) return <Page title="Flight" back="#/flights"><Empty>Flight not found</Empty></Page>;
  const crew = others(f, s.settings.me?.id);
  const checks = Object.values(s.events).filter(e => e.date === f.date);
  const meId = s.settings.me?.id;
  const seat = myPos(f, meId);
  const augmented = (f.crew || []).length >= 3;
  // tap a crew member's badge to set who sat with you (needed for old EK flights, which have no seats)
  const setPos = (id: string, pos: 'op' | 'aug') => {
    const crew: CrewMember[] = (f.crew || []).map(c => (c.id === id ? { ...c, pos } : c.id === meId && !c.pos && seat ? { ...c, pos: seat } : c));
    patch('flights', f.id, { crew });
  };
  return (
    <Page title={`EK${f.flt} · ${fmtDate(f.date)}`} back="#/flights"
      actions={<button class="iconbtn star" aria-label="Star" onClick={() => patch('flights', f.id, { star: !f.star })}>{f.star ? '★' : '☆'}</button>}>
      <div class="cols">
        <div>
          <Card>
            <div class="route"><div class="ap">{f.from}</div>
              <div class="mid">{f.atd ? `${f.atd}z → ${f.ata}z` : ''}<br />{hm(f.block)} block</div>
              <div class="ap">{f.to}</div></div>
          </Card>
          <Card>
            <dl class="kv">
              <dt>Date</dt><dd>{fmtDate(f.date)}</dd>
              <dt>Aircraft</dt><dd>{typeName(f.type, s.settings)} · {f.reg}</dd>
              <dt>Role</dt><dd>{f.role}{augmented && seat ? ` · ${seat === 'op' ? 'Operating' : 'Augmenting'}` : ''}</dd>
              <dt>Block</dt><dd>{hm(f.block)}</dd>
              <dt>Stick</dt><dd>{hm(f.stick)}</dd>
              <dt>Take off / Landing</dt><dd>{f.tko ? 'Yes' : 'No'} / {f.ldg ? 'Yes' : 'No'}</dd>
              {f.src === 'manual' ? <><dt>Source</dt><dd>Manual entry</dd></> : null}
            </dl>
            {f.sdc?.length ? <div class="chiprow">{f.sdc.map(c => <span key={c} class="chip"><b>{c}</b> {sdc[c] || ''}</span>)}</div> : null}
          </Card>
          {checks.length ? <Card title="Checks on this day">{checks.map(e => (
            <div key={e.id} class="check"><b>{e.event}</b> <span class={'chip ' + (/pass/i.test(e.status) ? 'good' : '')}>{e.status}</span>
              {e.trainer ? <div class="s">with <a href={'#/pilot/' + e.trainer.id}>{e.trainer.name}</a>{e.trainer.grade ? ` (${e.trainer.grade})` : ''}</div> : null}</div>))}
          </Card> : null}
          {crew.length ? <div class="list">{crew.map(c => {
            const pl = s.pilots[c.id];
            return <div key={c.id} class="li">
              <a class="main" href={'#/pilot/' + c.id}><div class="t">{c.name} <span class="acc">{'★'.repeat(pl?.rating || 0)}</span></div>
                <div class="s">{c.rank} · {c.id}{pl?.note ? ' · ' + pl.note.split('\n')[0] : ''}</div></a>
              {augmented ? <div class="seg sm">
                <button class={c.pos === 'op' ? 'on' : ''} onClick={() => setPos(c.id, 'op')}>Op</button>
                <button class={c.pos === 'aug' ? 'on' : ''} onClick={() => setPos(c.id, 'aug')}>Aug</button>
              </div> : <span class="muted">›</span>}
            </div>;
          })}</div> : null}
          {augmented && !crew.some(c => c.pos) ? <p class="lbl" style={{ margin: '-6px 4px 12px' }}>EK doesn't record who sat together. Set Op or Aug on each pilot so this flight counts only with your pair.</p> : null}
        </div>
        <div>
          <Card title="Notes">
            <AutoText key={f.id} value={f.note} onSave={v => patch('flights', f.id, { note: v })} rows={8}
              placeholder="Weather, approach, what went well, what to remember…" />
            <Field label="Tags (comma separated)"><TagInput key={f.id} value={f.tags} onSave={v => patch('flights', f.id, { tags: v })} placeholder="go-around, CAT3, crosswind" /></Field>
            <a class="btn sm" href={'#/edit-flight/' + encodeURIComponent(f.id)}>Edit flight</a>
          </Card>
        </div>
      </div>
    </Page>
  );
}
