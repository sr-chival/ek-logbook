import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { ChevronLeft } from 'lucide-preact';

export function go(hash: string, replace = false) {
  if (replace) location.replace(hash); else location.hash = hash;
}

export function Page(p: { title: string; back?: string; backLabel?: string; actions?: ComponentChildren; sub?: ComponentChildren; children: ComponentChildren }) {
  const goBack = () => (history.length > 1 ? history.back() : go(p.back!));
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => { const h = () => setScrolled(scrollY > 40); addEventListener('scroll', h, { passive: true }); return () => removeEventListener('scroll', h); }, []);
  return (
    <>
      <header class={'top' + (scrolled ? ' scrolled' : '')}>
        {p.back ? <button class="tbtn" aria-label="Back" onClick={goBack}><ChevronLeft size={24} strokeWidth={2.4} />{p.backLabel || ''}</button> : null}
        <div class="mini">{p.title}</div>
        <div class="spacer" />
        <SyncPill />
        {p.actions}
      </header>
      <main>
        <h1 class="title">{p.title}</h1>
        {p.sub ? <div class="subtitle">{p.sub}</div> : null}
        {p.children}
      </main>
    </>
  );
}

import { useStore } from '../lib/store';
function SyncPill() {
  const s = useStore();
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true), off = () => setOnline(false);
    addEventListener('online', on); addEventListener('offline', off);
    return () => { removeEventListener('online', on); removeEventListener('offline', off); };
  }, []);
  if (!online) return <span class="pill warn" title="Changes are saved on this device and sync when you're back online">Offline</span>;
  if (s.pending) return <span class="pill">Syncing</span>;
  return null;
}

export const Card = (p: { title?: string; class?: string; children: ComponentChildren; right?: ComponentChildren }) => (
  <section class={'card ' + (p.class || '')}>
    {p.title ? <h2>{p.title}{p.right ? <span class="h2r">{p.right}</span> : null}</h2> : null}
    {p.children}
  </section>
);

export function Chips<T extends string>(p: { options: [T, string][]; value: T; onChange: (v: T) => void }) {
  return (
    <div class="chips">
      {p.options.map(([k, l]) => <button key={k} class={p.value === k ? 'on' : ''} onClick={() => p.onChange(k)}>{l}</button>)}
    </div>
  );
}

/** Textarea that saves itself (debounced) and on leaving the screen. */
export function AutoText(p: { value?: string; onSave: (v: string) => void; placeholder?: string; rows?: number }) {
  const [v, setV] = useState(p.value || '');
  const timer = useRef<number>();
  const latest = useRef({ v, saved: p.value || '' });
  latest.current.v = v;
  // pick up changes synced from another device while not typing
  useEffect(() => { if (!timer.current && (p.value || '') !== latest.current.v) { setV(p.value || ''); latest.current.saved = p.value || ''; } }, [p.value]);
  const flush = () => {
    clearTimeout(timer.current); timer.current = undefined;
    if (latest.current.v !== latest.current.saved) { latest.current.saved = latest.current.v; p.onSave(latest.current.v); }
  };
  useEffect(() => flush, []);
  return (
    <textarea value={v} placeholder={p.placeholder} rows={p.rows || 5} onBlur={flush}
      onInput={e => { setV((e.target as HTMLTextAreaElement).value); clearTimeout(timer.current); timer.current = window.setTimeout(flush, 700); }} />
  );
}

export function TagInput(p: { value?: string[]; onSave: (v: string[]) => void; placeholder?: string }) {
  const [v, setV] = useState((p.value || []).join(', '));
  const save = () => {
    const tags = v.split(',').map(s => s.trim()).filter(Boolean);
    if (tags.join(',') !== (p.value || []).join(',')) p.onSave(tags);
  };
  return <input value={v} placeholder={p.placeholder} onInput={e => setV((e.target as HTMLInputElement).value)} onBlur={save}
    onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} />;
}

export function Stars(p: { value?: number; onChange: (v: number) => void }) {
  return (
    <div class="stars">
      {[1, 2, 3, 4, 5].map(i => <button key={i} aria-label={`${i} stars`} class={(p.value || 0) >= i ? 'on' : ''} onClick={() => p.onChange(p.value === i ? 0 : i)}>★</button>)}
    </div>
  );
}

export const Empty = (p: { children: ComponentChildren }) => <div class="empty">{p.children}</div>;

let toastTimer = 0;
export function toast(msg: string) {
  const t = document.getElementById('toast')!;
  t.textContent = msg; t.hidden = false;
  clearTimeout(toastTimer); toastTimer = window.setTimeout(() => (t.hidden = true), 3000);
}

export function Field(p: { label: string; children: ComponentChildren }) {
  return <label class="f"><span>{p.label}</span>{p.children}</label>;
}
