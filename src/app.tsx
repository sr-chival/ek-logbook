import { useEffect, useState } from 'preact/hooks';
import { House, Plane, MapPin, Users, Ellipsis } from 'lucide-preact';
import { Places } from './screens/Places';
import { Brief } from './screens/Brief';
import { MapView } from './screens/MapView';
import { BriefTemplate } from './screens/BriefTemplate';
import { Expiries } from './screens/Expiries';
import { ExpiryEdit } from './screens/ExpiryEdit';
import { PlaceView } from './screens/PlaceView';
import { useStore } from './lib/store';
import { applyTheme, themeVars } from './lib/themes';
import { configured } from './lib/firebase';
import { Login } from './screens/Login';
import { Home } from './screens/Home';
import { Flights } from './screens/Flights';
import { FlightView } from './screens/FlightView';
import { FlightEdit } from './screens/FlightEdit';
import { Training } from './screens/Training';
import { SimView } from './screens/SimView';
import { SimEdit } from './screens/SimEdit';
import { Pilots } from './screens/Pilots';
import { PilotView } from './screens/PilotView';
import { PilotEdit } from './screens/PilotEdit';
import { More } from './screens/More';
import { PriorEdit } from './screens/PriorEdit';
import { ThemeEditor } from './screens/ThemeEditor';
import { Layout } from './screens/Layout';
import { UpdateBanner } from './components/UpdateBanner';

const parse = () => {
  const m = (location.hash || '#/').match(/^#\/([^/]*)\/?(.*)$/) || [];
  return { name: m[1] || '', arg: decodeURIComponent(m[2] || '') };
};

const TABS = [
  ['', 'home', 'Home', House], ['flights', 'flights', 'Flights', Plane], ['places', 'places', 'Places', MapPin],
  ['pilots', 'pilots', 'Pilots', Users], ['more', 'more', 'More', Ellipsis],
] as const;
const TAB_OF: Record<string, string> = {
  '': 'home', flights: 'flights', flight: 'flights', 'edit-flight': 'flights', training: 'more', sim: 'more', 'edit-sim': 'more', places: 'places', place: 'places', brief: 'places', map: 'places', 'brief-template': 'more', expiries: 'more', expiry: 'more',
  pilots: 'pilots', pilot: 'pilots', 'pilot-edit': 'pilots', more: 'more', prior: 'more', theme: 'more', layout: 'more',
};

export function App() {
  const s = useStore();
  const [r, setR] = useState(parse());
  useEffect(() => {
    const h = () => { setR(parse()); window.scrollTo(0, 0); };
    addEventListener('hashchange', h); return () => removeEventListener('hashchange', h);
  }, []);
  useEffect(() => { if (s.user) applyTheme(themeVars(s.settings)); }, [s.settings.theme, s.settings.customThemes, s.user]);

  if (!configured) return <main class="center"><div class="card"><h2>Setup needed</h2><p>Firebase is not configured yet. See README.md.</p></div></main>;
  if (!s.authReady) return <main class="center muted">Loading…</main>;
  if (!s.user) return <Login />;

  const a = r.arg;
  const screen = (() => {
    switch (r.name) {
      case 'flights': return <Flights />;
      case 'flight': return <FlightView id={a} />;
      case 'edit-flight': return <FlightEdit id={a} />;
      case 'training': return <Training tab={a} />;
      case 'sim': return <SimView id={a} />;
      case 'edit-sim': return <SimEdit id={a} />;
      case 'places': return <Places />;
      case 'expiries': return <Expiries />;
      case 'expiry': return <ExpiryEdit id={a} />;
      case 'place': return <PlaceView key={a} code={a} />;
      case 'brief': return <Brief code={a} />;
      case 'map': return <MapView />;
      case 'brief-template': return <BriefTemplate />;
      case 'pilots': return <Pilots />;
      case 'pilot': return <PilotView id={a} />;
      case 'pilot-edit': return <PilotEdit id={a} />;
      case 'more': return <More />;
      case 'prior': return <PriorEdit id={a} />;
      case 'theme': return <ThemeEditor id={a} />;
      case 'layout': return <Layout />;
      default: return <Home />;
    }
  })();
  const tab = TAB_OF[r.name] || 'home';
  return (
    <div class="shell">
      <nav class="tabs">
        {TABS.map(([h, k, l, Icon]) => <a key={k} href={'#/' + h} aria-label={l} class={tab === k ? 'on' : ''}><Icon size={26} strokeWidth={tab === k ? 2.4 : 2} /></a>)}
      </nav>
      <div class="content">{s.loaded ? screen : <main class="center muted">Loading logbook…</main>}</div>
      <UpdateBanner />
    </div>
  );
}
