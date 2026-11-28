import { useRef } from 'preact/hooks';
import { signOut } from 'firebase/auth';
import { auth } from '../lib/firebase';
import { useStore, saveSettings, bulk, eraseAll, COLLS, type Coll } from '../lib/store';
import { BUILTIN, themeVars } from '../lib/themes';
import { hm, toMin, fmtDate, today } from '../lib/time';
import { sortFlights, captainOf, others, sortByDate, simMinutes, typeName } from '../lib/stats';
import { Page, Card, Field, toast } from '../components/ui';
import { ImportButton } from '../components/ImportButton';

declare const __APP_VERSION__: string;

function download(name: string, text: string, type: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name;
  document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

export function More() {
  const s = useStore();
  const restoreRef = useRef<HTMLInputElement>(null);
  const prior = Object.values(s.prior).sort((a, b) => (a.from || '').localeCompare(b.from || ''));
  const themes = [...Object.entries(BUILTIN).map(([id, t]) => ({ id, name: t.name, custom: false })), ...s.settings.customThemes.map(t => ({ id: t.id, name: t.name, custom: true }))];

  const backup = () => {
    const data: any = { app: 'ek-logbook', exported: new Date().toISOString(), settings: s.settings };
    for (const c of COLLS) data[c] = Object.values(s[c]);
    download(`logbook-backup-${today()}.json`, JSON.stringify(data, null, 1), 'application/json');
  };
  const restore = async (e: Event) => {
    const input = e.target as HTMLInputElement; const file = input.files?.[0]; input.value = '';
    if (!file) return;
    try {
      const d = JSON.parse(await file.text());
      if (d.app !== 'ek-logbook') throw new Error('Not a logbook backup file');
      if (!confirm('Merge this backup into your logbook? Records in the backup overwrite the same records here. Nothing else is deleted.')) return;
      const items: { c: Coll; id: string; data: any }[] = [];
      for (const c of COLLS) for (const x of d[c] || []) items.push({ c, id: x.id, data: x });
      await bulk(items);
      if (d.settings) saveSettings(d.settings);
      toast(`Restored ${items.length} records`);
    } catch (err: any) { toast(err.message); }
  };
  const csv = () => {
    const q = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const meId = s.settings.me?.id;
    const lines = [['Date', 'Type', 'Flight', 'Reg', 'From', 'To', 'ATD', 'ATA', 'Block', 'Stick', 'Role', 'Takeoff', 'Landing', 'SDC', 'Captain', 'Crew', 'Tags', 'Notes'].join(',')];
    for (const f of sortFlights(s.flights).reverse())
      lines.push([f.date, typeName(f.type, s.settings), f.flt, f.reg, f.from, f.to, f.atd, f.ata, hm(f.block), hm(f.stick), f.role, f.tko ? 'Y' : '', f.ldg ? 'Y' : '', (f.sdc || []).join(' '),
        captainOf(f, meId)?.name, others(f, meId).map(c => c.name).join('; '), (f.tags || []).join('; '), f.note].map(q).join(','));
    lines.push('', ['Date', 'Sim event', 'Device', 'Fleet', 'Length', 'Result', 'Trainer', 'Tags', 'Notes'].join(','));
    for (const x of sortByDate(s.sims).reverse())
      lines.push([x.date, x.event, x.device, x.fleet, hm(simMinutes(x, s.settings)), x.status, x.trainer?.name, (x.tags || []).join('; '), x.note].map(q).join(','));
    download(`logbook-${today()}.csv`, lines.join('\n'), 'text/csv');
  };
  const erase = async () => {
    if (!confirm('Erase ALL flights, sims, notes and pilots, on every device?')) return;
    if (prompt('Type ERASE to confirm') !== 'ERASE') return;
    await eraseAll(); toast('Erased');
  };
  const typeLines = Object.entries(s.settings.typeNames || {}).map(([k, v]) => `${k} = ${v}`).join('\n');

  return (
    <Page title="More">
      <div class="masonry">
        <div class="mcard"><Card title="Import">
          <p class="muted">From the EK portal: the <b>CrewLog Flight Time Report</b> for flights, and the <b>Training record</b> for sims. Same button for both. Re-import whenever you like: duplicates merge and your notes are never touched.</p>
          <ImportButton />
        </Card></div>

        <div class="mcard"><Card title="Prior experience">
          <p class="muted">Flying before EK, entered as totals. Counts toward total time and the type and role table.</p>
          {prior.length ? <div class="list flat">{prior.map(p => (
            <a key={p.id} class="li" href={'#/prior/' + p.id}><div class="main"><div class="t">{p.label}</div>
              <div class="s">{[p.type, p.role, p.from && fmtDate(p.from) + (p.to ? ' to ' + fmtDate(p.to) : '')].filter(Boolean).join(' · ')}</div></div>
              <div class="r">{hm(p.minutes)}</div></a>))}</div> : null}
          <a class="btn" href="#/prior/new">+ Add period</a>
        </Card></div>

        <div class="mcard"><Card title="Theme">
          <div class="themes">{themes.map(t => {
            const v = themeVars(s.settings, t.id);
            return <div key={t.id} class={'theme ' + (s.settings.theme === t.id ? 'on' : '')} style={{ background: v.bg, color: v.text, borderColor: s.settings.theme === t.id ? v.acc : v.line }}
              onClick={() => saveSettings({ theme: t.id })}>
              <i style={{ background: v.acc }} />{t.name}
              {t.custom ? <a class="tedit" style={{ color: v.acc2 }} href={'#/theme/' + t.id} onClick={e => e.stopPropagation()}>edit</a> : null}
            </div>;
          })}</div>
          <a class="btn" href="#/theme/new">+ Make your own</a>
        </Card></div>

        <div class="mcard"><Card title="Layout">
          <p class="muted">Choose and reorder the home screen cards, and what shows in the flight list.</p>
          <a class="btn" href="#/layout">Edit layout</a>
        </Card></div>

        <div class="mcard"><Card title="Settings">
          <Field label="Default sim session length (h:mm)">
            <input defaultValue={hm(s.settings.simMinutes)} onBlur={e => { const m = toMin((e.target as HTMLInputElement).value); if (m) saveSettings({ simMinutes: m }); }} />
          </Field>
          <Field label="Aircraft type names (EK code = name, one per line)">
            <textarea rows={3} defaultValue={typeLines} onBlur={e => {
              const o: Record<string, string> = {};
              for (const l of (e.target as HTMLTextAreaElement).value.split('\n')) { const [k, v] = l.split('=').map(x => x.trim()); if (k && v) o[k] = v; }
              saveSettings({ typeNames: o });
            }} />
          </Field>
        </Card></div>

        <div class="mcard"><Card title="Backup">
          <p class="muted">Your logbook is stored in your account and on every signed-in device. A backup file is an extra copy you keep yourself.</p>
          <div class="btns">
            <button class="btn" onClick={backup}>Save backup</button>
            <button class="btn" onClick={() => restoreRef.current?.click()}>Restore backup</button>
            <button class="btn" onClick={csv}>Export CSV</button>
          </div>
          <input ref={restoreRef} type="file" accept=".json,application/json" hidden onChange={restore} />
        </Card></div>

        <div class="mcard"><Card title="Account">
          <dl class="kv">
            {s.settings.me ? <><dt>Pilot</dt><dd>{s.settings.me.name} · {s.settings.me.id}</dd></> : null}
            <dt>Signed in as</dt><dd>{s.user?.email}</dd>
            <dt>Sync</dt><dd>{s.pending ? 'Changes waiting to sync' : s.fromCache ? 'Offline copy' : 'Up to date'}</dd>
            <dt>Records</dt><dd>{Object.keys(s.flights).length} flights · {Object.keys(s.sims).length} sims · {Object.keys(s.pilots).length} pilots</dd>
            <dt>Version</dt><dd>{__APP_VERSION__}</dd>
          </dl>
          <div class="btns" style={{ marginTop: '12px' }}>
            <button class="btn" onClick={() => confirm('Sign out on this device? Your data stays in your account.') && signOut(auth!)}>Sign out</button>
            <button class="btn danger" onClick={erase}>Erase everything</button>
          </div>
        </Card></div>
      </div>
    </Page>
  );
}
