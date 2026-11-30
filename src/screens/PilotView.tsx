import { useStore, patch } from '../lib/store';
import { hm } from '../lib/time';
import { sortFlights, sortByDate, sum } from '../lib/stats';
import { Page, AutoText, TagInput, Stars, Empty, Sect, Group, Row, day } from '../components/ui';
import { buildTrips, pairedWith } from '../lib/trips';
import { useRatingsShown } from '../lib/privacy';
import { gradeLabel } from '../lib/config';
import { flag, countryName } from '../lib/countries';

export function PilotView(p: { id: string }) {
  const s = useStore();
  const shown = useRatingsShown();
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
    <Page title={pl.name} sub={[pl.nat ? flag(pl.nat) + ' ' + countryName(pl.nat) : '', gradeLabel(pl.grade) || pl.rank, pl.id.startsWith('x-') ? '' : pl.id, pl.doj ? 'joined ' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][+pl.doj.slice(5, 7) - 1] + ' ' + pl.doj.slice(0, 4) : ''].filter(Boolean).join(' · ')} back="#/pilots" actions={<a class="tbtn" href={'#/pilot-edit/' + pl.id}>Edit</a>}>
      <div class="cols">
        <div>
          <Sect title="Together" />
          <Group class="stat2">
            <div><div class="lbl">Trips</div><div class="n">{tripCount}</div></div>
            <div><div class="lbl">Block</div><div class="n">{hm(sum(paired, f => f.block))}</div></div>
          </Group>
          {shown ? <Stars value={pl.rating} onChange={r => patch('pilots', pl.id, { rating: r })} /> : null}
          <Sect title="Notes" />
          <AutoText key={pl.id} value={pl.note} onSave={v => patch('pilots', pl.id, { note: v })} rows={7} placeholder="Notes" />
          <Sect title="Tags" />
          <TagInput key={pl.id} value={pl.tags} onSave={v => patch('pilots', pl.id, { tags: v })} placeholder="great, strict" />
        </div>
        <div>
          {sims.length || checks.length ? <>
            <Sect title="Training" />
            <Group>
              {sims.map(x => <Row key={x.id} href={'#/sim/' + encodeURIComponent(x.id)} k={x.event} s={`${day(x.date)} · ${x.device}`} />)}
              {checks.map(x => <Row key={x.id} k={x.event} s={`${day(x.date)} · ${x.status}`} />)}
            </Group>
          </> : null}
          {fs.length ? <>
            <Sect title="Flights" />
            <Group>{fs.map(f => (
              <Row key={f.id} href={'#/flight/' + encodeURIComponent(f.id)} k={`${f.from} → ${f.to}`}
                s={`${day(f.date)}${f.flt ? ' · EK' + +f.flt : ''}${pairedIds.has(f.id) ? '' : ' · other pair'}`} v={hm(f.block)} />))}
            </Group>
          </> : null}
        </div>
      </div>
    </Page>
  );
}
