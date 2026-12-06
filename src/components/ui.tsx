import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { ChevronLeft } from 'lucide-preact';
import { createPortal } from 'preact/compat';

export function go(hash: string, replace = false) {
  if (replace) location.replace(hash); else location.hash = hash;
}

export function Page(p: { title: string; back?: string; backLabel?: string; actions?: ComponentChildren; sub?: ComponentChildren; titleProps?: Record<string, any>; children: ComponentChildren }) {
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
        <h1 class="title" {...(p.titleProps || {})}>{p.title}</h1>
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
export function AutoText(p: { value?: string; onSave: (v: string) => void; placeholder?: string; rows?: number; grow?: boolean }) {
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
  // grow: the box fits its text, so short notes stay one line in a list
  const ta = useRef<HTMLTextAreaElement>(null);
  const fit = () => { const el = ta.current; if (p.grow && el) { el.style.height = 'auto'; el.style.height = el.scrollHeight + 'px'; } };
  useEffect(fit, [v]);
  return (
    <textarea ref={ta} class={p.grow ? 'bare grow' : undefined} value={v} placeholder={p.placeholder} rows={p.rows || 5} onBlur={flush}
      onInput={e => { setV((e.target as HTMLTextAreaElement).value); fit(); clearTimeout(timer.current); timer.current = window.setTimeout(flush, 700); }} />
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

const STAR = 'M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z';
/** 0 to 5 in half steps. Tap the left half of a star for a half. Tap the current value again to clear. */
export function Stars(p: { value?: number; onChange: (v: number) => void }) {
  const v = p.value || 0;
  const pick = (i: number, e: MouseEvent) => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const n = e.clientX - r.left < r.width / 2 ? i - 0.5 : i;
    p.onChange(n === v ? 0 : n);
  };
  return (
    <div class="stars2">
      {[1, 2, 3, 4, 5].map(i => (
        <span key={i} class="st" onClick={e => pick(i, e as any)} aria-label={`${i} stars`}>
          <svg viewBox="0 0 24 24" width="30" height="30"><path d={STAR} fill="#3a3a3c" /></svg>
          {v >= i - 0.5 ? <span class="half" style={{ width: v >= i ? '100%' : '50%' }}>
            <svg viewBox="0 0 24 24" width="30" height="30"><path d={STAR} fill="#ffcc00" /></svg></span> : null}
        </span>
      ))}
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

/* ---------- grouped list building blocks (see styles.css "grouped lists") ---------- */
import { ChevronRight } from 'lucide-preact';

export const Sect = (p: { title: string; right?: ComponentChildren }) => <div class="sect"><span>{p.title}</span>{p.right}</div>;
export const Group = (p: { children: ComponentChildren; class?: string }) => <div class={'group ' + (p.class || '')}>{p.children}</div>;

/** One row: label (with optional sub line) left, value right, chevron when it goes somewhere. */
export function Row(p: { k: ComponentChildren; s?: ComponentChildren; v?: ComponentChildren; href?: string; onClick?: () => void; left?: ComponentChildren; right?: ComponentChildren; strong?: boolean; danger?: boolean }) {
  const inner = <>
    {p.left}
    <span class="k"><span style={p.strong ? { fontWeight: 600 } : p.danger ? { color: 'var(--bad)' } : undefined}>{p.k}</span>{p.s ? <div class="s">{p.s}</div> : null}</span>
    {p.v != null ? <span class="v">{p.v}</span> : null}
    {p.right}
    {p.href ? <ChevronRight class="chev" size={18} /> : null}
  </>;
  if (p.href) return <a class="row" href={p.href}>{inner}</a>;
  if (p.onClick) return <button class="row" onClick={p.onClick}>{inner}</button>;
  return <div class="row">{inner}</div>;
}

export const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** "Fri 27 Nov" (adds the year when it isn't this year) */
export function day(iso?: string) {
  if (!iso) return '';
  const d = new Date(iso + 'T00:00:00Z');
  const y = iso.slice(0, 4) !== new Date().toISOString().slice(0, 4) ? ' ' + iso.slice(0, 4) : '';
  return `${DOW[d.getUTCDay()]} ${d.getUTCDate()} ${MONS[d.getUTCMonth()]}${y}`;
}

const pad2 = (n: number) => String(n).padStart(2, '0');
const ITEM = 44;

/** One scrolling wheel (iOS style): snaps to a value, reports it when the scroll settles. */
function Wheel(p: { count: number; value: number; onChange: (v: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const t = useRef<number>();
  useEffect(() => { if (ref.current) ref.current.scrollTop = p.value * ITEM; }, []);
  const onScroll = () => {
    clearTimeout(t.current);
    t.current = window.setTimeout(() => {
      const el = ref.current; if (!el) return;
      const i = Math.max(0, Math.min(p.count - 1, Math.round(el.scrollTop / ITEM)));
      p.onChange(i);
    }, 80);
  };
  return (
    <div class="wheel" ref={ref} onScroll={onScroll}>
      <div style={{ height: ITEM * 2 + 'px' }} />
      {Array.from({ length: p.count }, (_, i) => (
        <div key={i} class={'wi' + (i === p.value ? ' on' : '')} onClick={() => { ref.current!.scrollTo({ top: i * ITEM, behavior: 'smooth' }); }}>{pad2(i)}</div>
      ))}
      <div style={{ height: ITEM * 2 + 'px' }} />
    </div>
  );
}

/** 24 hour time (UTC). Tap to open a scrolling clock; Now sets the current UTC time. */
export function TimeInput(p: { value: string; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  const [hh, mm] = (p.value || '').split(':').map(Number);
  const [h, setH] = useState(0), [m, setM] = useState(0);
  const show = () => {
    const now = new Date();
    setH(Number.isFinite(hh) ? hh : now.getUTCHours());
    setM(Number.isFinite(mm) ? mm : now.getUTCMinutes());
    setOpen(true);
  };
  const done = (hv = h, mv = m) => { p.onChange(`${pad2(hv)}:${pad2(mv)}`); setOpen(false); };
  return (
    <>
      <button type="button" class="v timebtn" onClick={show}>{p.value || '--:--'}</button>
      {open ? createPortal(
        <div class="sheet-bg" onClick={() => setOpen(false)}>
          <div class="sheet" onClick={e => e.stopPropagation()}>
            <div class="sheet-top">
              <button class="link" onClick={() => { const n = new Date(); done(n.getUTCHours(), n.getUTCMinutes()); }}>Now</button>
              <b>{pad2(h)}:{pad2(m)}z</b>
              <button class="link" style={{ fontWeight: 600 }} onClick={() => done()}>Done</button>
            </div>
            <div class="wheels">
              <Wheel count={24} value={h} onChange={setH} />
              <span class="colon">:</span>
              <Wheel count={60} value={m} onChange={setM} />
              <div class="wsel" />
            </div>
          </div>
        </div>, document.body) : null}
    </>
  );
}

/** Green / amber / red picker. Tap the selected one again to clear. */
export function Lights(p: { value?: string; onChange: (v: 'g' | 'a' | 'r' | '') => void }) {
  const opts: ['g' | 'a' | 'r', string][] = [['g', 'var(--good)'], ['a', 'var(--warn)'], ['r', 'var(--bad)']];
  return <div class="lights">{opts.map(([k, c]) => (
    <button key={k} aria-label={k} class={p.value === k ? 'on' : ''} style={{ '--c': c } as any} onClick={() => p.onChange(p.value === k ? '' : k)} />
  ))}</div>;
}

/** Flight number, coloured by its green / amber / red rating. */
export const FltNo = (p: { flt: string; light?: string }) =>
  <span class={p.light ? 'fltno ' + p.light : undefined}>EK{+p.flt || p.flt}</span>;

/** Long press (0.5 s) handlers for any element. A normal tap or a scroll does nothing. */
export function longPress(fn: () => void) {
  let t = 0, x = 0, y = 0;
  const start = (cx: number, cy: number) => { x = cx; y = cy; clearTimeout(t); t = window.setTimeout(() => { navigator.vibrate?.(10); fn(); }, 500); };
  const move = (cx: number, cy: number) => { if (Math.abs(cx - x) > 8 || Math.abs(cy - y) > 8) clearTimeout(t); };
  const stop = () => clearTimeout(t);
  return {
    onTouchStart: (e: TouchEvent) => start(e.touches[0].clientX, e.touches[0].clientY),
    onTouchMove: (e: TouchEvent) => move(e.touches[0].clientX, e.touches[0].clientY),
    onTouchEnd: stop, onTouchCancel: stop,
    onMouseDown: (e: MouseEvent) => start(e.clientX, e.clientY), onMouseMove: (e: MouseEvent) => move(e.clientX, e.clientY),
    onMouseUp: stop, onMouseLeave: stop,
    onContextMenu: (e: Event) => e.preventDefault(),
  };
}

/** Bottom sheet editor for one value. options = tap choices instead of text (Yes/No, A/B/C). */
export function EditSheet(p: { title: string; value: string; options?: string[]; always?: boolean; onSave: (v: string) => void; onClose: () => void }) {
  const [v, setV] = useState(p.value);
  const ta = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { const el = ta.current; if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } }, []);
  // always: save even unchanged (confirming a generic airport fact makes it my own)
  const done = (val: string) => { if (val !== p.value || (p.always && val)) p.onSave(val); p.onClose(); };
  return createPortal(
    <div class="sheet-bg" onClick={p.onClose}>
      <div class="sheet" onClick={e => e.stopPropagation()}>
        <div class="sheet-top">
          <button class="link" onClick={p.onClose}>Cancel</button>
          <b>{p.title}</b>
          <button class="link" style={{ fontWeight: 600 }} onClick={() => done(v.trim())}>Save</button>
        </div>
        {p.options ? <div class="seg" style={{ display: 'flex' }}>{p.options.map(o =>
          <button key={o} style={{ flex: 1, padding: '10px' }} class={v === o ? 'on' : ''} onClick={() => done(o)}>{o}</button>)}</div>
          : <textarea ref={ta} rows={6} value={v} onInput={e => setV((e.target as HTMLTextAreaElement).value)} />}
        <div class="group" style={{ marginTop: '12px' }}><button class="row" onClick={() => done('')}><span class="k" style={{ color: 'var(--bad)' }}>Clear</span></button></div>
      </div>
    </div>, document.body);
}
