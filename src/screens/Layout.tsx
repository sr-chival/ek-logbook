import { ChevronUp, ChevronDown } from 'lucide-preact';
import { useStore, saveSettings } from '../lib/store';
import { HOME_CARDS, LIST_FIELDS, DEFAULT_HOME_CARDS, DEFAULT_LIST_FIELDS } from '../lib/config';
import { homeCards } from './Home';
import { Page, Sect, Group, Row } from '../components/ui';

export function Layout() {
  const s = useStore();
  const cards = homeCards(s.settings.homeCards);
  const setCards = (c: typeof cards) => saveSettings({ homeCards: c.map(x => (x.hidden ? { id: x.id, hidden: true } : { id: x.id })) });
  const move = (i: number, d: number) => { const c = [...cards]; const [x] = c.splice(i, 1); c.splice(i + d, 0, x); setCards(c); };
  const fields = s.settings.listFields;
  const arrow = { background: 'none', border: 0, color: 'var(--acc)', padding: '4px', cursor: 'pointer' };
  return (
    <Page title="Layout" back="#/more">
      <Sect title="Home" right={<button onClick={() => setCards(DEFAULT_HOME_CARDS.map(id => ({ id })))}>Reset</button>} />
      <Group>{cards.map((c, i) => (
        <Row key={c.id} k={HOME_CARDS[c.id]}
          left={<input type="checkbox" class="switch" checked={!c.hidden} onChange={() => setCards(cards.map(x => x.id === c.id ? { ...x, hidden: !x.hidden } : x))} />}
          right={<>
            <button style={{ ...arrow, opacity: i === 0 ? .3 : 1 }} disabled={i === 0} onClick={() => move(i, -1)} aria-label="Up"><ChevronUp size={20} /></button>
            <button style={{ ...arrow, opacity: i === cards.length - 1 ? .3 : 1 }} disabled={i === cards.length - 1} onClick={() => move(i, 1)} aria-label="Down"><ChevronDown size={20} /></button>
          </>} />))}
      </Group>
      <Sect title="Flight list" right={<button onClick={() => saveSettings({ listFields: DEFAULT_LIST_FIELDS })}>Reset</button>} />
      <Group>{Object.entries(LIST_FIELDS).filter(([k]) => k !== 'sdc' && k !== 'stick').map(([k, l]) => (
        <Row key={k} k={l} right={<input type="checkbox" class="switch" checked={fields.includes(k)}
          onChange={() => saveSettings({ listFields: fields.includes(k) ? fields.filter(f => f !== k) : [...fields, k] })} />} />))}
      </Group>
    </Page>
  );
}
