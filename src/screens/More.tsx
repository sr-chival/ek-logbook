import { useRef, useState } from 'preact/hooks';
import { syncNow, updateApp } from '../lib/update';
import { signOut } from 'firebase/auth';
import { auth } from '../lib/firebase';
import { useStore, saveSettings, lastSynced, bulk, eraseAll, COLLS, type Coll } from '../lib/store';
import { BUILTIN, themeVars } from '../lib/themes';
import { hm, toMin, today } from '../lib/time';
import { sortFlights, captainOf, others, sortByDate, simMinutes, typeName } from '../lib/stats';
import { Page, toast, Sect, Group, Row } from '../components/ui';
import { Check } from 'lucide-preact';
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
  const [busy, setBusy] = useState(false);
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
      toast(items.length ? `Restored ${items.length} records` : "Restored");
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

  return (
    <Page title="More">
      <Group>
        <div class="row"><span class="k">Import</span><ImportButton label="Choose file" /></div>
      </Group>
      <div class="lbl" style={{ margin: '0 16px' }}>Roster PDF, Flight Time Report or Training record</div>

      <Group><Row k="Expiries" href="#/expiries" /><Row k="Training" s="Sims and checks" href="#/training" /><Row k="Briefing template" href="#/brief-template" /></Group>

      <Sect title="Prior experience" right={<a href="#/prior/new">Add</a>} />
      {prior.length ? <Group>{prior.map(p => <Row key={p.id} href={'#/prior/' + p.id} k={p.label} s={[p.type, p.role].filter(Boolean).join(' · ')} v={hm(p.minutes)} />)}</Group>
        : <Group><Row k="None yet" href="#/prior/new" /></Group>}

      <Sect title="Appearance" />
      <Group>
        {themes.map(t => {
          const v = themeVars(s.settings, t.id);
          return <Row key={t.id} onClick={() => saveSettings({ theme: t.id })} left={<span class="dot" style={{ background: v.acc, width: '14px', height: '14px' }} />}
            k={t.name} right={<>{t.custom ? <a class="acc" style={{ fontSize: '15px' }} href={'#/theme/' + t.id} onClick={e => e.stopPropagation()}>Edit</a> : null}
              {s.settings.theme === t.id ? <Check size={20} class="acc" /> : null}</>} />;
        })}
        <Row k="Make your own" href="#/theme/new" />
        <Row k="Home layout" href="#/layout" />
      </Group>

      <Sect title="Settings" />
      <Group>
        <label class="row"><span class="k">Default sim length</span>
          <input class="v" defaultValue={hm(s.settings.simMinutes)} onBlur={e => { const m = toMin((e.target as HTMLInputElement).value); if (m) saveSettings({ simMinutes: m }); }} /></label>
        <label class="row"><span class="k">Home base</span>
          <input class="v caps" maxLength={3} defaultValue={s.settings.base || 'DXB'} onBlur={e => { const b = (e.target as HTMLInputElement).value.trim().toUpperCase(); if (b.length === 3) saveSettings({ base: b }); }} /></label>
      </Group>

      <Sect title="Backup" />
      <Group>
        <Row k="Save backup" onClick={backup} />
        <Row k="Restore backup" onClick={() => restoreRef.current?.click()} />
        <Row k="Export CSV" onClick={csv} />
      </Group>
      <input ref={restoreRef} type="file" accept=".json,application/json" hidden onChange={restore} />

      <Sect title="Account" />
      <Group>
        <Row k={s.settings.me?.name || 'Signed in'} s={s.user?.email} v={s.pending ? 'Syncing' : 'Synced'} />
        <Row k={busy ? 'Syncing…' : 'Sync and update'} v={lastSynced ? 'Synced ' + new Date(lastSynced).toTimeString().slice(0, 5) : ''} onClick={async () => {
          if (busy) return;
          setBusy(true);
          const synced = await syncNow().catch(() => false);
          const u = await updateApp().catch(() => 'latest' as const);
          setBusy(false);
          toast(u === 'offline' ? 'No connection' : u === 'updating' ? 'Updating' : synced ? 'Synced. Up to date' : 'Up to date');
        }} />
        <Row k="Version" v={__APP_VERSION__ + ' UTC'} />
        <Row k="Sign out" onClick={() => { if (confirm('Sign out on this device?')) signOut(auth!); }} />
        <Row k="Erase everything" danger onClick={erase} />
      </Group>
    </Page>
  );
}
