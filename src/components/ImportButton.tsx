import { useRef, useState } from 'preact/hooks';
import { importFile } from '../lib/importer';
import { toast } from './ui';

/** One button for both EK exports. The file type is detected from its columns. */
export function ImportButton(p: { label?: string }) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const onFile = async (e: Event) => {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0]; input.value = '';
    if (!file) return;
    setBusy(true);
    try {
      const r = await importFile(file);
      const what = { flights: 'Flights', training: 'Training', roster: 'Roster', pilots: 'Pilots' }[r.kind];
      toast(`${what}: ${r.added} new, ${r.updated} updated, ${r.unchanged} unchanged${r.extra ? '. ' + r.extra : ''}`);
    } catch (err: any) { toast(err.message || String(err)); }
    setBusy(false);
  };
  return (
    <>
      <button class="btn-pill" disabled={busy} onClick={() => ref.current?.click()}>{busy ? 'Importing…' : p.label || 'Import'}</button>
      <input ref={ref} type="file" accept=".xlsx,.xls,.pdf,.json,.txt,application/pdf,application/json,text/plain" hidden onChange={onFile} data-testid="import" />
    </>
  );
}
