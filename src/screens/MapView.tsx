import { useMemo, useState } from 'preact/hooks';
import { geoNaturalEarth1, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import LAND from 'world-atlas/land-110m.json';
import GEO from '../data/airportGeo.json';
import { useStore } from '../lib/store';
import { Page, Group, Sect, go } from '../components/ui';
import { placeIndex, cityOf } from './Places';
import { flag, countryName } from '../lib/countries';

const geo = GEO as unknown as Record<string, [number, number, string]>;
const W = 1000, H = 520;
// centred on the Gulf so most of the network sits mid-map
const projection = geoNaturalEarth1().rotate([-50, 0]).fitExtent([[4, 4], [W - 4, H - 4]], { type: 'Sphere' } as any);

/** Where I've been: a dot per airport visited (bigger = more visits), and the countries. Drawn offline. */
export function MapView() {
  const s = useStore();
  const [sel, setSel] = useState<string | null>(null);
  const land = useMemo(() => geoPath(projection)(feature(LAND as any, (LAND as any).objects.land) as any) || '', []);
  const base = s.settings.base || 'DXB';
  const visited = Object.values(placeIndex(s)).filter(p => p.visits > 0 && geo[p.code]);
  const countries: Record<string, number> = {};
  for (const p of visited) countries[geo[p.code][2]] = (countries[geo[p.code][2]] || 0) + p.visits;
  const xy = (c: string) => projection([geo[c][1], geo[c][0]])!;
  const selP = visited.find(p => p.code === sel);
  return (
    <Page title="Map" back="#/places">
      <div class="map">
        <svg viewBox={`0 0 ${W} ${H}`} onClick={() => setSel(null)}>
          <path d={geoPath(projection)({ type: 'Sphere' } as any) || ''} class="sea" />
          <path d={land} class="land" />
          {geo[base] ? (() => { const [x, y] = xy(base); return <circle cx={x} cy={y} r={7} class="base" />; })() : null}
          {visited.map(p => {
            const [x, y] = xy(p.code);
            return <circle key={p.code} cx={x} cy={y} r={3.5 + Math.sqrt(p.visits) * 1.6} class={'dot' + (sel === p.code ? ' on' : '')}
              onClick={e => { e.stopPropagation(); sel === p.code ? go('#/place/' + p.code) : setSel(p.code); }} />;
          })}
          {selP ? (() => { const [x, y] = xy(selP.code); return <text x={x} y={y - 14} class="maplabel">{selP.code}</text>; })() : null}
        </svg>
      </div>
      {selP ? <Group><a class="row" href={'#/place/' + selP.code}><span class="code">{selP.code}</span><span class="k">{cityOf(selP.code)}</span><span class="v">{selP.visits}</span></a></Group> : null}
      <Group class="stat2">
        <div><div class="lbl">Airports</div><div class="n">{visited.length}</div></div>
        <div><div class="lbl">Countries</div><div class="n">{Object.keys(countries).length}</div></div>
      </Group>
      <Sect title="Countries" />
      <Group>{Object.entries(countries).sort((a, b) => b[1] - a[1]).map(([c, n]) => (
        <div key={c} class="row"><span class="k">{flag(c)} {countryName(c)}</span><span class="v">{n}</span></div>))}
      </Group>
    </Page>
  );
}
