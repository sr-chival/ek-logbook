import { useStore, saveSettings } from '../lib/store';
import { HOME_CARDS, LIST_FIELDS, DEFAULT_HOME_CARDS, DEFAULT_LIST_FIELDS } from '../lib/config';
import { homeCards } from './Home';
import { Page, Card } from '../components/ui';

export function Layout() {
  const s = useStore();
  const cards = homeCards(s.settings.homeCards);
  const setCards = (c: typeof cards) => saveSettings({ homeCards: c.map(x => (x.hidden ? { id: x.id, hidden: true } : { id: x.id })) });
  const move = (i: number, d: number) => { const c = [...cards]; const [x] = c.splice(i, 1); c.splice(i + d, 0, x); setCards(c); };
  const fields = s.settings.listFields;
  return (
    <Page title="Layout" back="#/more">
      <div class="cols">
        <Card title="Home screen cards">
          <div class="list flat">{cards.map((c, i) => (
            <div key={c.id} class="li">
              <label class="main check-l"><input type="checkbox" checked={!c.hidden} onChange={() => setCards(cards.map(x => x.id === c.id ? { ...x, hidden: !x.hidden } : x))} /> {HOME_CARDS[c.id]}</label>
              <button class="btn sm" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up">↑</button>
              <button class="btn sm" disabled={i === cards.length - 1} onClick={() => move(i, 1)} aria-label="Move down">↓</button>
            </div>))}
          </div>
          <button class="btn sm" onClick={() => setCards(DEFAULT_HOME_CARDS.map(id => ({ id })))}>Reset</button>
        </Card>
        <Card title="Flight list shows">
          <div class="list flat">{Object.entries(LIST_FIELDS).map(([k, l]) => (
            <label key={k} class="li check-l"><input type="checkbox" checked={fields.includes(k)}
              onChange={() => saveSettings({ listFields: fields.includes(k) ? fields.filter(f => f !== k) : [...fields, k] })} /> {l}</label>))}
          </div>
          <button class="btn sm" onClick={() => saveSettings({ listFields: DEFAULT_LIST_FIELDS })}>Reset</button>
        </Card>
      </div>
    </Page>
  );
}
