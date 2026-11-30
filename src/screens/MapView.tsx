import { useMemo, useState } from 'preact/hooks';
import { geoProjection, geoPath } from 'd3-geo';
import { feature, mesh } from 'topojson-client';
import { Plus } from 'lucide-preact';
import WORLD from 'world-atlas/countries-110m.json';
import GEO from '../data/airportGeo.json';
import { useStore, saveSettings } from '../lib/store';
import { Page, Group, Sect, Row, EditSheet, go, toast } from '../components/ui';
import { placeIndex, cityOf } from './Places';
import { flag, countryName } from '../lib/countries';

const geo = GEO as unknown as Record<string, [number, number, string]>;
const W = 1000;
// Miller projection: the classic flat wall-map look. Antarctica left out.
const miller = (l: number, p: number) => [l, 1.25 * Math.log(Math.tan(Math.PI / 4 + 0.4 * p))] as [number, number];
const world = WORLD as any;
const countries = feature(world, world.objects.countries) as any;
countries.features = countries.features.filter((f: any) => f.id !== '010');
const projection = geoProjection(miller).fitWidth(W, countries);
const path = geoPath(projection);
const H = Math.ceil(path.bounds(countries)[1][1]) + 2;

/** Where I've been: a dot per airport (flown in the logbook, or added to "Also been to"), plus countries. Offline. */
export function MapView() {
  const s = useStore();
  const [sel, setSel] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const shapes = useMemo(() => ({
    land: path(countries) || '',
    borders: path(mesh(world, world.objects.countries, (a: any, b: any) => a !== b) as any) || '',
  }), []);
  const base = s.settings.base || 'DXB';
  const extra = (s.settings.visitedExtra || []).filter(c => geo[c]);
  const idx = placeIndex(s);
  const flown = Object.values(idx).filter(p => p.visits > 0 && geo[p.code]).map(p => p.code);
  const all = [...new Set([...flown, ...extra])];
  const visits = (c: string) => idx[c]?.visits || 0;
  const byCountry: Record<string, number> = {};
  for (const c of all) byCountry[geo[c][2]] = (byCountry[geo[c][2]] || 0) + visits(c);
  // dots stay a similar size on screen whether the map is phone width or iPad width
  const r = 4.5 * Math.max(1, 760 / Math.min(window.innerWidth, 1100));
  const xy = (c: string) => projection([geo[c][1], geo[c][0]])!;
  const setExtra = (list: string[]) => saveSettings({ visitedExtra: [...new Set(list)].sort() });
  const add = (text: string) => {
    const codes = text.toUpperCase().split(/[^A-Z]+/).filter(Boolean);
    const bad = codes.filter(c => !geo[c]);
    if (bad.length) toast(`Unknown: ${bad.join(', ')}`);
    setExtra([...(s.settings.visitedExtra || []), ...codes.filter(c => geo[c])]);
  };
  return (
    <Page title="Map" back="#/places" actions={<button class="tbtn bold" onClick={() => setAdding(true)}>Add</button>}>
      <div class="map">
        <svg viewBox={`0 0 ${W} ${H}`} onClick={() => setSel(null)}>
          <path d={shapes.land} class="land" />
          <path d={shapes.borders} class="borders" />
          {geo[base] ? (() => { const [x, y] = xy(base); return <circle cx={x} cy={y} r={r + 3} class="base" />; })() : null}
          {all.map(c => {
            const [x, y] = xy(c);
            return <circle key={c} cx={x} cy={y} r={r} class={'dot' + (sel === c ? ' on' : '')}
              onClick={e => { e.stopPropagation(); sel === c && idx[c] ? go('#/place/' + c) : setSel(c); }} />;
          })}
          {sel && geo[sel] ? (() => { const [x, y] = xy(sel); return <text x={x} y={y - 12} class="maplabel">{sel}</text>; })() : null}
        </svg>
      </div>
      {sel ? <Group><Row left={<span class="code">{sel}</span>} k={cityOf(sel) || sel} v={visits(sel) || ''} href={idx[sel] ? '#/place/' + sel : undefined} /></Group> : null}
      <Group class="stat2">
        <div><div class="lbl">Airports</div><div class="n">{all.length}</div></div>
        <div><div class="lbl">Countries</div><div class="n">{Object.keys(byCountry).length}</div></div>
      </Group>
      <Sect title="Countries" />
      <Group>{Object.entries(byCountry).sort((a, b) => b[1] - a[1] || countryName(a[0]).localeCompare(countryName(b[0]))).map(([c, n]) => (
        <div key={c} class="row"><span class="k">{flag(c)} {countryName(c)}</span><span class="v">{n || ''}</span></div>))}
      </Group>
      <Sect title="Also been to" />
      <Group>
        {extra.map(c => <Row key={c} left={<span class="code">{c}</span>} k={cityOf(c) || c}
          right={<button class="link" style={{ color: 'var(--bad)' }} onClick={() => setExtra(extra.filter(x => x !== c))}>Remove</button>} />)}
        <Row left={<Plus size={20} class="acc" />} k={<span class="acc">Add airport</span>} onClick={() => setAdding(true)} />
      </Group>
      {adding ? <EditSheet title="Airport codes" value="" onSave={add} onClose={() => setAdding(false)} /> : null}
    </Page>
  );
}
