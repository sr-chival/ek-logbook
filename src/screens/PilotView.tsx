import { useStore, patch } from '../lib/store';
import { hm, fmtDate } from '../lib/time';
import { sortFlights, sortByDate, sum } from '../lib/stats';
import { Page, Card, AutoText, TagInput, Stars, Empty, Field } from '../components/ui';
import { buildTrips, pairedWith } from '../lib/trips';

export function PilotView(p: { id: string }) {
  const s = useStore();
  const pl = s.pilots[p.id];
  if (!pl) return <Page title="Pilot" back="#/pilots"><Empty>Pilot not found</Empty></Page>;
  const meId = s.settings.me?.id;
  const fs = sortFlights(s.flights).filter(f => (f.crew || []).some(c => c.id === p.id));
  const paired = fs.filter(f => pairedWith(f, meId).some(c => c.id === p.id));
  const pairedIds = new Set(paired.map(f => f.id));
  const tripCount = buildTrips(Object.values(s.flights), s.settings.base || 'DXB').filter(t => t.flights.some(f => pairedIds.has(f.id))).length;
  const sims = sortByDate(s.sims).filter(x => x.trainer?.id === p.id);
  const checks = sortByDate(s.events).filter(x => x.trainer?.id === p.id);
  return (
    <Page title={pl.name} back="#/pilots">
      <div class="cols">
        <div>
          <Card>
            <dl class="kv">
              <dt>Staff no.</dt><dd>{pl.id}</dd>
              {pl.rank ? <><dt>Rank</dt><dd>{pl.rank}</dd></> : null}
              {pl.grade ? <><dt>Trainer grade</dt><dd>{pl.grade}</dd></> : null}
              <dt>Trips together</dt><dd>{tripCount}</dd>
              <dt>Sectors on the same crew</dt><dd>{fs.length}</dd>
              {fs.length ? <><dt>Block together</dt><dd>{hm(sum(paired, f => f.block))}</dd>
                <dt>First / last</dt><dd>{fmtDate(fs[fs.length - 1].date)} / {fmtDate(fs[0].date)}</dd></> : null}
            </dl>
            <Stars value={pl.rating} onChange={r => patch('pilots', pl.id, { rating: r })} />
          </Card>
          <Card title="Notes">
            <AutoText key={pl.id} value={pl.note} onSave={v => patch('pilots', pl.id, { note: v })} rows={7}
              placeholder="What they're like, how they run the flight deck, what they like briefed…" />
            <Field label="Tags"><TagInput key={pl.id} value={pl.tags} onSave={v => patch('pilots', pl.id, { tags: v })} placeholder="great, strict, fun" /></Field>
          </Card>
        </div>
        <div>
          {sims.length || checks.length ? <Card title="Training with them"><div class="list flat">
            {sims.map(x => <a key={x.id} class="li" href={'#/sim/' + encodeURIComponent(x.id)}><div class="main"><div class="t">{x.event}</div><div class="s">{fmtDate(x.date)} · {x.device}</div></div></a>)}
            {checks.map(x => <div key={x.id} class="li"><div class="main"><div class="t">{x.event}</div><div class="s">{fmtDate(x.date)} · {x.status}</div></div></div>)}
          </div></Card> : null}
          {fs.length ? <div class="list">{fs.map(f => (
            <a key={f.id} class="li" href={'#/flight/' + encodeURIComponent(f.id)}>
              <div class="main"><div class="t">{f.from} → {f.to}{f.note ? <span class="dot" /> : null}</div><div class="s">{fmtDate(f.date)} · EK{f.flt} · {f.reg}</div></div>
              <div class="r">{hm(f.block)}</div></a>))}
          </div> : null}
        </div>
      </div>
    </Page>
  );
}
