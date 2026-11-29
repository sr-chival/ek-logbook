import { useStore } from '../lib/store';
import { BRIEFING } from '../lib/config';
import { lightMap, fltKey } from '../lib/fltRating';
import { Page, Sect, Group, Empty, FltNo, day } from '../components/ui';
import { cityOf } from './Places';
import { starText } from '../lib/privacy';

/** Read-only destination briefing: only what's filled in, big and readable. Edit on the airport page. */
export function Brief(p: { code: string }) {
  const s = useStore();
  const code = p.code.toUpperCase();
  const pl = s.places[code];
  const b = pl?.briefing || {};
  const base = s.settings.base || 'DXB';
  const next = Object.values(s.roster).filter(r => r.to === code && r.from === base && r.date >= new Date().toISOString().slice(0, 10)).sort((a, b2) => a.date.localeCompare(b2.date))[0];
  const sections = BRIEFING.map(sec => ({ ...sec, items: sec.subs.filter(([k]) => b[k]?.trim()) })).filter(sec => sec.items.length);
  const hotel = pl?.layover?.hotel?.trim();
  return (
    <Page title={`${code} brief`} back={'#/place/' + code}
      sub={[cityOf(code), pl?.rating ? starText(pl.rating) : ''].filter(Boolean).join(' · ')}
      actions={<a class="tbtn" href={'#/place/' + code}>Edit</a>}>
      {next ? <Group><div class="row"><span class="k"><FltNo flt={next.flt} light={lightMap(s.places)[fltKey(next.flt)]} /> · {day(next.date)} · {next.std}z</span></div></Group> : null}
      {!sections.length && !hotel ? <Empty>Nothing written for {code} yet</Empty> : null}
      <div class="cols brief">
        {sections.map(sec => (
          <div key={sec.key}>
            <Sect title={sec.label} />
            <Group>{sec.items.map(([k, l]) => (
              <div key={k} class="row note-row">
                {sec.subs.length > 1 ? <div class="lab">{l}</div> : null}
                <div class="btext">{b[k]}</div>
              </div>))}
            </Group>
          </div>
        ))}
        {hotel ? <div><Sect title="Hotel" /><Group><div class="row note-row"><div class="btext">{hotel}</div></div></Group></div> : null}
      </div>
    </Page>
  );
}
