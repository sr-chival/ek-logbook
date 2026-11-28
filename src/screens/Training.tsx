import { useStore } from '../lib/store';
import { sortByDate, sum, simMinutes } from '../lib/stats';
import { hm, fmtDate, MON } from '../lib/time';
import { Page, Chips, Empty, go } from '../components/ui';

export function Training(p: { tab: string }) {
  const s = useStore();
  const tab = p.tab === 'checks' ? 'checks' : 'sims';
  const sims = sortByDate(s.sims);
  const checks = sortByDate(s.events);
  const flightOn = (d: string) => Object.values(s.flights).find(f => f.date === d);
  const years = [...new Set(sims.map(x => x.date.slice(0, 4)))];
  return (
    <Page title="Training" actions={tab === 'sims' ? <a class="btn sm pri" href="#/edit-sim/new">+ Add</a> : null}>
      <Chips options={[['sims', `Sims (${sims.length})`], ['checks', `Aircraft checks (${checks.length})`]]} value={tab} onChange={t => go('#/training/' + t, true)} />
      {tab === 'sims' ? (
        !sims.length ? <Empty>No sim sessions. Import the EK Training record from More, or add one.</Empty> : <>
          <div class="lbl" style={{ margin: '4px' }}>{sims.length} sessions · {hm(sum(sims, x => simMinutes(x, s.settings)))} · default length {hm(s.settings.simMinutes)} (change in More)</div>
          {years.map(y => {
            const g = sims.filter(x => x.date.startsWith(y));
            return <div key={y}>
              <div class="month"><span>{y}</span><span>{hm(sum(g, x => simMinutes(x, s.settings)))} · {g.length}</span></div>
              <div class="list">{g.map(x => (
                <a key={x.id} class="li" href={'#/sim/' + encodeURIComponent(x.id)}>
                  <div class="date"><b>{+x.date.slice(8)}</b><span>{MON[+x.date.slice(5, 7) - 1]}</span></div>
                  <div class="main"><div class="t">{x.event} {x.star ? <span class="acc">★</span> : null}{x.note ? <span class="dot" /> : null}</div>
                    <div class="s">{x.device} · {x.fleet}{x.trainer ? ' · ' + x.trainer.name : ''}{x.status && x.status !== 'Objectives Achieved' ? ' · ' + x.status : ''}</div></div>
                  <div class="r"><div class="t">{hm(simMinutes(x, s.settings))}</div></div>
                </a>))}
              </div>
            </div>;
          })}
        </>
      ) : (
        !checks.length ? <Empty>No aircraft checks. Import the EK Training record from More.</Empty> :
          <div class="list">{checks.map(e => {
            const f = flightOn(e.date);
            return <a key={e.id} class="li" href={f ? '#/flight/' + encodeURIComponent(f.id) : (e.trainer ? '#/pilot/' + e.trainer.id : '#/training/checks')}>
              <div class="main"><div class="t">{e.event}</div>
                <div class="s">{fmtDate(e.date)}{f ? ` · ${f.from}-${f.to}` : ''}{e.trainer ? ' · ' + e.trainer.name : ''}</div></div>
              <div class="r"><span class={'chip ' + (/pass/i.test(e.status) ? 'good' : '')}>{e.status}</span></div>
            </a>;
          })}</div>
      )}
    </Page>
  );
}
