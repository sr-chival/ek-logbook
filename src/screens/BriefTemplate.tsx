import { useState } from 'preact/hooks';
import { Plus } from 'lucide-preact';
import { useStore } from '../lib/store';
import { BRIEF_FACTS, BRIEFING } from '../lib/config';
import { addBriefField, renameBriefField, removeBriefField, setBuiltinShown } from '../lib/briefTemplate';
import { Page, Sect, Group, Row, EditSheet } from '../components/ui';

/** The briefing template for every airport: switch built-in fields on/off, add, rename and remove my own. */
export function BriefTemplate() {
  const s = useStore();
  const hidden = new Set(s.settings.briefHidden || []);
  const [sheet, setSheet] = useState<{ sec: string; key?: string; label: string } | null>(null);
  const sections = [{ key: 'facts', label: 'Facts', subs: BRIEF_FACTS }, ...BRIEFING.filter(x => x.key !== 'overview')];
  return (
    <Page title="Briefing template" back="#/more">
      {sections.map(sec => (
        <div key={sec.key}>
          <Sect title={sec.label} />
          <Group>
            {sec.subs.filter(([k]) => k !== sec.key).map(([k, l]) => (
              <Row key={k} k={l} right={<input type="checkbox" class="switch" checked={!hidden.has(k)} onChange={e => setBuiltinShown(k, (e.target as HTMLInputElement).checked)} />} />
            ))}
            {(s.settings.briefExtra?.[sec.key] || []).map(f => (
              <Row key={f.key} k={f.label} s="Own field" onClick={() => setSheet({ sec: sec.key, key: f.key, label: f.label })} v="Edit" />
            ))}
            <Row left={<Plus size={20} class="acc" />} k={<span class="acc">Add field</span>} onClick={() => setSheet({ sec: sec.key, label: '' })} />
          </Group>
        </div>
      ))}
      {sheet ? <EditSheet title={sheet.key ? 'Rename field' : 'New field'} value={sheet.label}
        onSave={v => (sheet.key ? (v ? renameBriefField(sheet.sec, sheet.key, v) : removeBriefField(sheet.sec, sheet.key)) : addBriefField(sheet.sec, v))}
        onClose={() => setSheet(null)} /> : null}
    </Page>
  );
}
