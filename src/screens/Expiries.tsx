import { useStore, bulk } from '../lib/store';
import { expiryOf, leftText, STANDARD } from '../lib/expiry';
import { Page, Group, Row, Empty, day } from '../components/ui';
import type { Expiry } from '../lib/types';

/** Sorted soonest first; items with no date go last. */
export function sortedExpiries(s: ReturnType<typeof useStore>) {
  const sims = Object.values(s.sims), events = Object.values(s.events);
  return Object.values(s.expiries).map(x => ({ x, e: expiryOf(x, sims, events) }))
    .sort((a, b) => (a.e.date || '9999').localeCompare(b.e.date || '9999') || (a.x.order ?? 99) - (b.x.order ?? 99));
}

export const ExpiryRow = ({ x, e }: { x: Expiry; e: ReturnType<typeof expiryOf> }) => (
  <Row href={'#/expiry/' + x.id} left={<span class={'dot ' + (e.status === 'none' ? '' : e.status)} />} k={x.name}
    s={e.date ? day(e.date) : 'Set date'} v={<span style={{ color: e.status === 'bad' ? 'var(--bad)' : e.status === 'warn' ? 'var(--warn)' : undefined }}>{leftText(e.left)}</span>} />
);

export function Expiries() {
  const s = useStore();
  const list = sortedExpiries(s);
  const addStandard = () => bulk(STANDARD.map((x, i) => {
    const id = 'e_' + x.name!.toLowerCase().replace(/\W+/g, '-');
    return { c: 'expiries' as const, id, data: { id, warn: 60, order: i, ...x } };
  }));
  // standard items not in the list yet (e.g. ones added in a later version)
  const have = new Set(Object.values(s.expiries).map(x => x.name.toLowerCase()));
  const missing = STANDARD.filter(x => !have.has(x.name!.toLowerCase()));
  const addOne = (x: Partial<Expiry>) => { const id = 'e_' + x.name!.toLowerCase().replace(/\W+/g, '-'); bulk([{ c: 'expiries', id, data: { id, warn: 60, order: STANDARD.indexOf(x), ...x } }]); };
  return (
    <Page title="Expiries" back="#/more" actions={<a class="tbtn bold" href="#/expiry/new">Add</a>}>
      {list.length ? <Group>{list.map(({ x, e }) => <ExpiryRow key={x.id} x={x} e={e} />)}</Group> : <>
        <Empty>No expiries yet</Empty>
        <Group><Row k="Add the standard list" s="Medical, licence, LPC/OPC, line check, ELP, EK ID, passport, visa, SEP, DG, CRM" onClick={addStandard} /></Group>
      </>}
      {list.length && missing.length ? <div style={{ marginTop: '24px' }}><Group>{missing.map(x => <Row key={x.name} k={<span class="acc">Add {x.name}</span>} onClick={() => addOne(x)} />)}</Group></div> : null}
    </Page>
  );
}
