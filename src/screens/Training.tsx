import { useStore } from '../lib/store';
import { sortByDate, sum, simMinutes } from '../lib/stats';
import { hm } from '../lib/time';
import { Page, Empty, go, Sect, Group, Row, day } from '../components/ui';

export function Training(p: { tab: string }) {
  const s = useStore();
  const tab = p.tab === 'checks' ? 'checks' : 'sims';
  const sims = sortByDate(s.sims);
  const checks = sortByDate(s.events);
  const flightOn = (d: string) => Object.values(s.flights).find(f => f.date === d);
  const years = [...new Set(sims.map(x => x.date.slice(0, 4)))];
  return (
    <Page title="Training" back="#/more" actions={tab === 'sims' ? <a class="tbtn bold" href="#/edit-sim/new">Add</a> : null}>
      <div class="seg" style={{ display: 'flex', marginBottom: '8px' }}>
        <button style={{ flex: 1 }} class={tab === 'sims' ? 'on' : ''} onClick={() => go('#/training/sims', true)}>Sims</button>
        <button style={{ flex: 1 }} class={tab === 'checks' ? 'on' : ''} onClick={() => go('#/training/checks', true)}>Checks</button>
      </div>
      {tab === 'sims' ? (
        !sims.length ? <Empty>No sims yet</Empty> : years.map(y => {
          const g = sims.filter(x => x.date.startsWith(y));
          return <div key={y}>
            <Sect title={y} right={<span>{hm(sum(g, x => simMinutes(x, s.settings)))}</span>} />
            <Group>{g.map(x => (
              <Row key={x.id} href={'#/sim/' + encodeURIComponent(x.id)} k={<>{x.event}{x.star ? <span class="acc"> ★</span> : null}</>}
                s={[day(x.date), x.device, x.trainer?.name].filter(Boolean).join(' · ')} />))}
            </Group>
          </div>;
        })
      ) : (
        !checks.length ? <Empty>No checks yet</Empty> : <>
          <Sect title=" " />
          <Group>{checks.map(e => {
            const f = flightOn(e.date);
            return <Row key={e.id} href={f ? '#/flight/' + encodeURIComponent(f.id) : e.trainer ? '#/pilot/' + e.trainer.id : undefined}
              left={<span class={'dot ' + (/pass/i.test(e.status) ? 'good' : '')} />}
              k={e.event} s={[day(e.date), f ? `${f.from}-${f.to}` : '', e.trainer?.name].filter(Boolean).join(' · ')} />;
          })}</Group>
        </>
      )}
    </Page>
  );
}
